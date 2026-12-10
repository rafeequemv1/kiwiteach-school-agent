// One-off export of every table in the old Supabase project, row for row.
//
//   NODE_USE_ENV_PROXY=1 node scripts/supabase-export/export-tables.mjs <out-dir>
//
// Needs SUPABASE_URL and a secret key sent as the `apikey` header (in our
// cloud sessions a network proxy adds it). Writes, for each table:
//   <out-dir>/tables/<table>.ndjson   one JSON row per line, ordered by primary key
//   <out-dir>/schema.json             columns, Postgres types and primary keys
//   <out-dir>/manifest.json           row counts, checked against Supabase's own count
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const url = process.env.SUPABASE_URL ?? 'https://vxryarparkhmhzrqdskm.supabase.co';
const key = process.env.SUPABASE_SECRET_KEY ?? 'proxy-injected';
const out = process.argv[2];
if (!out) throw new Error('usage: export-tables.mjs <out-dir>');
mkdirSync(path.join(out, 'tables'), { recursive: true });

const headers = { apikey: key };

async function get(pathname, extra = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${url}${pathname}`, { headers: { ...headers, ...extra } });
    if (res.ok || res.status === 206) return res;
    if (attempt >= 5 || res.status < 500)
      throw new Error(`${pathname}: ${res.status} ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

const spec = await (await get('/rest/v1/', { accept: 'application/openapi+json' })).json();
const schema = {};
for (const [name, def] of Object.entries(spec.definitions ?? {})) {
  const columns = Object.entries(def.properties ?? {}).map(([col, p]) => ({
    name: col,
    format: p.format ?? p.type,
    pk: /<pk\/>/.test(p.description ?? ''),
    required: (def.required ?? []).includes(col),
  }));
  schema[name] = { columns, primaryKey: columns.filter((c) => c.pk).map((c) => c.name) };
}
writeFileSync(path.join(out, 'schema.json'), JSON.stringify(schema, null, 2));

const manifest = {};
for (const [table, info] of Object.entries(schema)) {
  const encoded = encodeURIComponent(table);
  const order = info.primaryKey.map((c) => `${encodeURIComponent(c)}.asc`).join(',');
  // Wide rows (embeddings, generated documents) come in smaller pages.
  const pageSize = /embedding|preview|artifact|chunk|tests$/.test(table) ? 100 : 1000;
  const file = createWriteStream(path.join(out, 'tables', `${table}.ndjson`));
  let rows = 0;
  let expected = null;
  for (let from = 0; ; from += pageSize) {
    const res = await get(`/rest/v1/${encoded}?select=*${order ? `&order=${order}` : ''}`, {
      range: `${from}-${from + pageSize - 1}`,
      prefer: 'count=exact',
    });
    const total = res.headers.get('content-range')?.split('/')[1];
    if (total && total !== '*') expected = Number(total);
    const page = await res.json();
    for (const row of page) file.write(`${JSON.stringify(row)}\n`);
    rows += page.length;
    if (page.length < pageSize) break;
  }
  await new Promise((r) => file.end(r));
  manifest[table] = { rows, expected, ok: expected === null || rows === expected };
  console.log(
    `${manifest[table].ok ? 'ok ' : 'BAD'} ${table}: ${rows}${expected === null ? '' : ` of ${expected}`}`,
  );
}
writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
const bad = Object.entries(manifest).filter(([, m]) => !m.ok);
if (bad.length) throw new Error(`row counts differ for: ${bad.map(([t]) => t).join(', ')}`);
