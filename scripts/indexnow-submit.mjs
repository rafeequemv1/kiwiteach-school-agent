// Tells IndexNow (Bing, Yandex, Seznam, Naver and others share it) that the
// public pages changed, after a deploy. Reads the URLs from every sitemap the
// built robots.txt lists (dist/sitemap-index.xml, and every sitemap it lists) and
// posts them in one request.
//
//   node scripts/indexnow-submit.mjs
//
// The key is public by design: search engines check that
// https://www.kiwiteach.com/<key>.txt (apps/site/public/<key>.txt) holds it;
// the key is in packages/shared/src/indexnow.ts.
// This never fails a deploy: any problem is logged and it exits 0.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOST = 'www.kiwiteach.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  // Node 22 loads the .ts module directly (type stripping).
  const { INDEXNOW_KEY } = await import(
    pathToFileURL(path.join(repo, 'packages/shared/src/indexnow.ts')).href
  );
  const robots = readFileSync(path.join(repo, 'dist', 'robots.txt'), 'utf8');
  const files = [...robots.matchAll(/^Sitemap:\s*(\S+)/gim)].map((m) => new URL(m[1]).pathname);
  const urls = new Set();
  const queue = files.length ? files : ['/sitemap.xml'];
  for (const file of queue) {
    const sitemap = readFileSync(path.join(repo, 'dist', file), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    // A sitemap index (sitemap-index.xml) lists sitemaps, not pages: read each of them.
    if (/<sitemapindex/.test(sitemap)) queue.push(...locs.map((loc) => new URL(loc).pathname));
    else for (const loc of locs) urls.add(loc);
  }
  const urlList = [...urls].filter((url) => new URL(url).host === HOST);
  if (urlList.length === 0) {
    console.log('indexnow: no URLs in the sitemap; nothing to submit');
    return;
  }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  console.log(`indexnow: submitted ${urlList.length} URLs, HTTP ${res.status}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (err) {
    console.log(`indexnow: not submitted (${err instanceof Error ? err.message : String(err)})`);
  }
  process.exit(0);
}
