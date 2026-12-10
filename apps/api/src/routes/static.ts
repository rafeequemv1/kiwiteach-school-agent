import { APP_PATH } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';

/**
 * Buckets that were public in Supabase Storage. Their files are served to
 * anyone, as before; files from private buckets are never served from here.
 */
export const PUBLIC_BUCKETS = new Set([
  'question-images',
  'question-figures',
  'chapters',
  'branding-assets',
  'rays-database-images',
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
  // (Asking the assets for a missing path would answer with the website's home page, because the
  // site is a single-page app too, so pages and files are told apart by name.)
  .get(`${APP_PATH}/*`, async (c) => {
    const name = c.req.path.split('/').pop() ?? '';
    if (!name.includes('.')) {
      return c.env.ASSETS.fetch(new Request(new URL(APP_PATH, c.req.url), c.req.raw));
    }
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.headers.get('content-type')?.startsWith('text/html')) return c.text('Not found', 404);
    return asset;
  })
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
