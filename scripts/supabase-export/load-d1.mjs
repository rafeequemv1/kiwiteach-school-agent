// Loads the exported Supabase exam content into D1 (the tables made by
// packages/db/migrations/0002_content.sql). Safe to run again: each table is
// emptied first, then filled, then its row count is checked against the export.
//
//   Remote (needs a Cloudflare token with D1 edit, in CLOUDFLARE_API_TOKEN):
//     node scripts/supabase-export/load-d1.mjs <export-dir> --remote
//   Local (the database `wrangler dev` uses, after db:migrate:local):
//     node scripts/supabase-export/load-d1.mjs <export-dir> --local
//
// Links to Supabase storage are rewritten to this Worker's /files/<bucket>/...
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_TABLES } from './content-tables.mjs';
import { literal, quoteId, toCell } from './sqlite.mjs';

const ACCOUNT_ID = 'a44a23ae4dd5a15c13d38f27f007af4e';
const DATABASE_ID = 'ed3d8ea4-f060-4c8b-b9ac-96b5a4d47828';
const STORAGE_PREFIX =
  /https:\/\/vxryarparkhmhzrqdskm\.supabase\.co\/storage\/v1\/object\/public\//g;
const MAX_STATEMENT = 90_000; // D1 refuses statements over 100 KB
const MAX_BATCH_BYTES = 900_000;
const MAX_BATCH_STATEMENTS = 40;

const [exportDir, mode] = process.argv.slice(2);
if (!exportDir || !['--remote', '--local'].includes(mode)) {
  throw new Error('usage: load-d1.mjs <export-dir> --remote|--local');
}
const schema = JSON.parse(readFileSync(path.join(exportDir, 'schema.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(path.join(exportDir, 'manifest.json'), 'utf8'));

export const rewriteLinks = (cell) =>
  typeof cell === 'string' ? cell.replace(STORAGE_PREFIX, '/files/') : cell;

/** Statements that insert every row of a table: many rows per statement where they fit. */
function insertStatements(table) {
  const columns = schema[table].columns;
  const head = `INSERT INTO ${quoteId(table)} (${columns.map((c) => quoteId(c.name)).join(', ')}) VALUES `;
  const lines = readFileSync(path.join(exportDir, 'tables', `${table}.ndjson`), 'utf8')
    .split('\n')
    .filter(Boolean);
  const statements = [];
  let values = [];
  let size = head.length;
  const flush = () => {
    if (values.length) statements.push({ sql: head + values.join(',\n') });
    values = [];
    size = head.length;
  };
  for (const line of lines) {
    const row = JSON.parse(line);
    const cells = columns.map((c) => rewriteLinks(toCell(row[c.name], c.format)));
    const tuple = `(${cells.map(literal).join(', ')})`;
    if (head.length + tuple.length > MAX_STATEMENT) {
      // Too big to write out: send the values as bound parameters instead.
      statements.push({ sql: `${head}(${cells.map(() => '?').join(', ')})`, params: cells });
      continue;
    }
    if (size + tuple.length + 2 > MAX_STATEMENT) flush();
    values.push(tuple);
    size += tuple.length + 2;
  }
  flush();
  return { statements, rows: lines.length };
}

function batches(statements) {
  const out = [];
  let current = [];
  let bytes = 0;
  for (const s of statements) {
    const n = s.sql.length + (s.params ? JSON.stringify(s.params).length : 0);
    if (current.length && (bytes + n > MAX_BATCH_BYTES || current.length >= MAX_BATCH_STATEMENTS)) {
      out.push(current);
      current = [];
      bytes = 0;
    }
    current.push(s);
    bytes += n;
  }
  if (current.length) out.push(current);
  return out;
}

async function remoteExecutor() {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN is not set');
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DATABASE_ID}/query`;
  return {
    async run(batch) {
      for (let attempt = 1; ; attempt++) {
        const res = await fetch(url, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            batch: batch.map(({ sql, params }) => ({ sql, params: params ?? [] })),
          }),
        });
        const body = await res.json().catch(() => null);
        if (res.ok && body?.success) return body.result.map((r) => r.results ?? []);
        const message = JSON.stringify(body?.errors ?? res.status);
        if (attempt >= 4 || (res.status < 500 && res.status !== 429))
          throw new Error(`D1 query failed: ${message}`);
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      }
    },
    async close() {},
  };
}

async function localExecutor() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const apiDir = path.join(here, '../../apps/api');
  const { createRequire } = await import('node:module');
  const { getPlatformProxy } = createRequire(path.join(apiDir, 'package.json'))('wrangler');
  const proxy = await getPlatformProxy({
    configPath: path.join(apiDir, 'wrangler.jsonc'),
    persist: { path: path.join(apiDir, '.wrangler/state/v3') },
  });
  const db = proxy.env.DB;
  return {
    async run(batch) {
      const results = await db.batch(
        batch.map(({ sql, params }) => db.prepare(sql).bind(...(params ?? []))),
      );
      return results.map((r) => r.results ?? []);
    },
    close: () => proxy.dispose(),
  };
}

const executor = mode === '--remote' ? await remoteExecutor() : await localExecutor();
try {
  // Children first when emptying, parents first when filling.
  await executor.run(
    [...CONTENT_TABLES].reverse().map((t) => ({ sql: `DELETE FROM ${quoteId(t)}` })),
  );
  for (const table of CONTENT_TABLES) {
    const { statements, rows } = insertStatements(table);
    const groups = batches(statements);
    for (const [i, group] of groups.entries()) {
      await executor.run(group);
      process.stdout.write(`\r${table}: batch ${i + 1}/${groups.length}`);
    }
    const [[{ n }]] = await executor.run([{ sql: `SELECT count(*) AS n FROM ${quoteId(table)}` }]);
    const expected = manifest.tables?.[table]?.rows ?? manifest[table]?.rows ?? rows;
    if (n !== expected) throw new Error(`${table}: ${n} rows in D1, ${expected} in the export`);
    process.stdout.write(`\r${table}: ${n} rows\x1b[K\n`);
  }
} finally {
  await executor.close();
}
