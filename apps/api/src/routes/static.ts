import { APP_PATH } from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env';
import {
  IISER_PAPER,
  NEET_PAPER,
  type PaperExam,
  type PaperRow,
  paperSection,
} from '../lib/pyq-page';
import { DEFAULT_EXAM, yearQuestions } from '../lib/pyq-public';
import { asVisitor } from '../lib/tenant';

/** Questions of a past-paper page that show their answer (the free preview's count). */
const PAPER_PAGE_ANSWERS = 10;
/** How long a year page with its questions is kept in the edge cache. */
const PAPER_PAGE_CACHE = 'public, max-age=3600';

/**
 * Buckets that were public in Supabase Storage. Their files are served to
 * anyone, as before; files from private buckets are never served from here.
 */
export const PUBLIC_BUCKETS = new Set([
  'question-images',
  'question-figures',
  'chapters',
  'branding-assets',
  'study-innovation-images',
  'pyq-images',
  'reference-question-images',
  'neet_assets',
  'blog-images',
]);

const FILE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';

/** Non-API paths the Worker answers: the app's deep links and moved files. */
export const staticRoutes = new Hono<AppEnv>()
  // The app is a single page: /app/<section>/... gets the app's page, files come from the build.
  // (Asking the assets for a missing path answers with the website's not-found page, an HTML
  // page, so pages and files are told apart by name.)
  .get(`${APP_PATH}/*`, async (c) => {
    const name = c.req.path.split('/').pop() ?? '';
    if (!name.includes('.')) {
      return c.env.ASSETS.fetch(new Request(new URL(APP_PATH, c.req.url), c.req.raw));
    }
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.headers.get('content-type')?.startsWith('text/html')) return c.text('Not found', 404);
    return asset;
  })
  // A past-paper year page: its pre-rendered HTML with the paper's questions put
  // into the fallback, so crawlers read the questions (lib/pyq-page.ts).
  .get('/neet/pyq/:year{[0-9]{4}}', (c) => paperPage(c, DEFAULT_EXAM, NEET_PAPER))
  .get('/iiser/pyq/:year{[0-9]{4}}', (c) => paperPage(c, 'iiser-iat', IISER_PAPER))
  // The old app lived at /dashboard/<section>; the same sections now live at /app/<section>.
  .get('/dashboard', (c) => c.redirect(APP_PATH, 301))
  .get('/dashboard/*', (c) => {
    const url = new URL(c.req.url);
    return c.redirect(`${APP_PATH}${url.pathname.slice('/dashboard'.length)}${url.search}`, 301);
  })
  .get('/files/:bucket/*', async (c) => {
    const bucket = c.req.param('bucket');
    const rest = decodeURIComponent(c.req.path.slice(`/files/${bucket}/`.length));
    if (!PUBLIC_BUCKETS.has(bucket) || !rest || rest.split('/').includes('..')) {
      return c.text('Not found', 404);
    }
    const object = await c.env.FILES.get(`${bucket}/${rest}`, {
      onlyIf: c.req.raw.headers,
    });
    if (!object) return c.text('Not found', 404);
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('cache-control', FILE_CACHE);
    headers.set('x-content-type-options', 'nosniff');
    // Files are data, never pages: an uploaded SVG or HTML file must not run scripts here.
    headers.set(
      'content-security-policy',
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    if (!('body' in object)) return new Response(null, { status: 304, headers });
    return new Response(object.body, { headers });
  });

/** A year page of past papers, with that year's questions put into its HTML. */
async function paperPage(c: Context<AppEnv>, exam: string, paper: PaperExam) {
  const page = await c.env.ASSETS.fetch(new Request(new URL(c.req.path, c.req.url), c.req.raw));
  if (!page.ok || !page.headers.get('content-type')?.startsWith('text/html')) return page;
  const year = Number(c.req.param('year'));
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`${paper.path}/${year}?v=2`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  let section = '';
  try {
    const rows = (await asVisitor(c, (db) =>
      yearQuestions(db, exam, year, 500),
    )) as unknown as PaperRow[];
    section = paperSection(year, rows, PAPER_PAGE_ANSWERS, paper);
  } catch (err) {
    // Without its questions the page is still the page; never fail it for them.
    console.error('paper page questions', err);
    return page;
  }
  const html = (await page.text()).replace('</main>', `${section}\n</main>`);
  const headers = new Headers(page.headers);
  headers.set('cache-control', PAPER_PAGE_CACHE);
  headers.delete('content-length');
  headers.delete('etag');
  const res = new Response(html, { status: 200, headers });
  if (cache && section) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}
