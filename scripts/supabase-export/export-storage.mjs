// One-off download of every file in every Supabase storage bucket.
//
//   NODE_USE_ENV_PROXY=1 node scripts/supabase-export/export-storage.mjs <out-dir>
//
// Writes <out-dir>/storage/<bucket>/<path> and <out-dir>/storage-manifest.json
// (bucket, path, size, content type, public flag, sha256) for checking later.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const url = process.env.SUPABASE_URL ?? 'https://vxryarparkhmhzrqdskm.supabase.co';
const headers = { apikey: process.env.SUPABASE_SECRET_KEY ?? 'proxy-injected' };
const out = process.argv[2];
if (!out) throw new Error('usage: export-storage.mjs <out-dir>');

async function call(pathname, init = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${url}${pathname}`, {
        ...init,
        headers: { ...headers, ...init.headers },
      });
      if (res.ok) return res;
      if (attempt >= 5 || (res.status < 500 && res.status !== 429)) {
        throw new Error(`${pathname}: ${res.status} ${await res.text()}`);
      }
    } catch (err) {
      if (attempt >= 5) throw err;
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

async function list(bucket, prefix) {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await call(`/storage/v1/object/list/${bucket}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prefix,
        limit: 1000,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });
    const page = await res.json();
    for (const entry of page) {
      const full = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) files.push(...(await list(bucket, full)));
      else
        files.push({
          path: full,
          size: entry.metadata?.size ?? null,
          type: entry.metadata?.mimetype ?? null,
        });
    }
    if (page.length < 1000) return files;
  }
}

const buckets = await (await call('/storage/v1/bucket')).json();
const manifest = [];
const queue = [];
for (const bucket of buckets) {
  const files = await list(bucket.id, '');
  console.log(`${bucket.id}: ${files.length} files`);
  for (const f of files) queue.push({ bucket: bucket.id, public: bucket.public, ...f });
}

let done = 0;
async function worker() {
  for (;;) {
    const item = queue.shift();
    if (!item) return;
    const target = path.join(out, 'storage', item.bucket, item.path);
    let body;
    if (existsSync(target)) body = readFileSync(target);
    else {
      const encoded = item.path.split('/').map(encodeURIComponent).join('/');
      const res = await call(`/storage/v1/object/authenticated/${item.bucket}/${encoded}`);
      body = Buffer.from(await res.arrayBuffer());
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, body);
    }
    const sha256 = createHash('sha256').update(body).digest('hex');
    manifest.push({ ...item, bytes: body.length, sha256 });
    if (++done % 500 === 0) console.log(`downloaded ${done}`);
  }
}
await Promise.all(Array.from({ length: 16 }, worker));
manifest.sort((a, b) => `${a.bucket}/${a.path}`.localeCompare(`${b.bucket}/${b.path}`));
writeFileSync(
  path.join(out, 'storage-manifest.json'),
  JSON.stringify({ buckets, files: manifest }, null, 2),
);
const short = manifest.filter((f) => f.size !== null && f.size !== f.bytes);
console.log(
  `files ${manifest.length}, bytes ${manifest.reduce((s, f) => s + f.bytes, 0)}, size mismatches ${short.length}`,
);
