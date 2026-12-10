// Uploads the Supabase export to R2.
//
//   NODE_USE_ENV_PROXY=1 CLOUDFLARE_API_TOKEN=... \
//     node scripts/supabase-export/upload-r2.mjs <export-dir>
//
// kiwiteach-files   files from the public buckets, at <bucket>/<path>; the
//                   Worker serves them at /files/<bucket>/<path>.
// kiwiteach-archive everything, private: every table (NDJSON), the schema and
//                   manifests, and every file from every bucket at
//                   storage/<bucket>/<path>. Kept until each old feature is
//                   rebuilt on its own D1 tables.
//
// Safe to run again: objects already in R2 with the same size are skipped.
// Uses Cloudflare's R2 object API, so a token with R2 edit is all it needs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ACCOUNT_ID = 'a44a23ae4dd5a15c13d38f27f007af4e';
const FILES_BUCKET = 'kiwiteach-files';
const ARCHIVE_BUCKET = 'kiwiteach-archive';
const WORKERS = Number(process.env.R2_WORKERS ?? 16);

const exportDir = process.argv[2];
if (!exportDir) throw new Error('usage: upload-r2.mjs <export-dir>');
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) throw new Error('CLOUDFLARE_API_TOKEN is not set');

const api = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets`;
const objectUrl = (bucket, key) =>
  `${api}/${bucket}/objects/${key.split('/').map(encodeURIComponent).join('/')}`;

const storage = JSON.parse(readFileSync(path.join(exportDir, 'storage-manifest.json'), 'utf8'));
const jobs = [];
for (const f of storage.files) {
  const file = path.join(exportDir, 'storage', f.bucket, f.path);
  const type = f.type || 'application/octet-stream';
  if (f.public)
    jobs.push({ bucket: FILES_BUCKET, key: `${f.bucket}/${f.path}`, file, type, size: f.bytes });
  jobs.push({
    bucket: ARCHIVE_BUCKET,
    key: `storage/${f.bucket}/${f.path}`,
    file,
    type,
    size: f.bytes,
  });
}
for (const name of readdirSync(path.join(exportDir, 'tables'))) {
  const file = path.join(exportDir, 'tables', name);
  jobs.push({
    bucket: ARCHIVE_BUCKET,
    key: `tables/${name}`,
    file,
    type: 'application/x-ndjson',
    size: statSync(file).size,
  });
}
for (const name of ['schema.json', 'manifest.json', 'storage-manifest.json']) {
  const file = path.join(exportDir, name);
  jobs.push({
    bucket: ARCHIVE_BUCKET,
    key: name,
    file,
    type: 'application/json',
    size: statSync(file).size,
  });
}

async function request(url, init) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { authorization: `Bearer ${token}`, ...init.headers },
    });
    if (res.ok || res.status === 404 || (res.status < 500 && res.status !== 429) || attempt >= 5)
      return res;
    await res.arrayBuffer();
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

/** Key -> size of every object already in a bucket. */
async function existing(bucket) {
  const sizes = new Map();
  let cursor = '';
  do {
    const res = await request(
      `${api}/${bucket}/objects?per_page=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
      {},
    );
    const body = await res.json();
    if (!body.success) throw new Error(`listing ${bucket} failed: ${JSON.stringify(body.errors)}`);
    for (const o of body.result) sizes.set(o.key, Number(o.size));
    cursor = body.result_info?.is_truncated ? body.result_info.cursor : '';
  } while (cursor);
  return sizes;
}

const already = {
  [FILES_BUCKET]: await existing(FILES_BUCKET),
  [ARCHIVE_BUCKET]: await existing(ARCHIVE_BUCKET),
};
const uploaded = (job) => already[job.bucket].get(job.key) === job.size;

let done = 0;
let skipped = 0;
const failed = [];
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      if (uploaded(job)) skipped++;
      else {
        const res = await request(objectUrl(job.bucket, job.key), {
          method: 'PUT',
          headers: { 'content-type': job.type },
          body: readFileSync(job.file),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
      }
    } catch (err) {
      failed.push(`${job.bucket}/${job.key}: ${err.message}`);
    }
    if (++done % 500 === 0)
      console.log(`${done} done (${skipped} already there, ${failed.length} failed)`);
  }
}

const total = jobs.length;
await Promise.all(Array.from({ length: WORKERS }, worker));
console.log(
  `${total} objects: ${done - skipped - failed.length} uploaded, ${skipped} already there, ${failed.length} failed`,
);
if (failed.length) {
  console.log(failed.slice(0, 20).join('\n'));
  process.exit(1);
}
