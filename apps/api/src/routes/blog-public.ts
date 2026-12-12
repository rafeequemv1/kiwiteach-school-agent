import { BLOG_SLUG_RE, PublicBlogParams, routes } from '@kiwiteach/shared';
import siteHeaders from '@kiwiteach/shared/site-headers.json';
import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { publicBlogList, publicBlogPost } from '../lib/blog';
import {
  EMPTY_SITEMAP,
  FALLBACK_SHELL,
  mergeSitemap,
  rewriteBlogIndex,
  rewritePostPage,
} from '../lib/blog-seo';
import { validate } from '../lib/validate';

/**
 * The blog for visitors (decision 0022). The site's own posts are static
 * files; posts written in the app come from D1 (through the cache in
 * lib/blog.ts) and win over a static post with the same slug:
 *
 *   /api/public/blog[/:slug]  JSON for the site's blog pages
 *   /blog/<slug>              a D1 post: the site's page with the post's head and article
 *                             rendered in; any other slug falls through to the static files
 *   /blog                     the static index with the D1 posts added to its list
 *   /sitemap.xml              the static sitemap plus the D1 posts
 */

/** Browsers and shared caches may keep these briefly; a publish clears the Worker's cache. */
const PAGE_CACHE = 'public, max-age=60, must-revalidate';

type Ctx = Context<AppEnv>;

function withSiteHeaders(res: Response, contentType?: string): Response {
  const out = new Response(res.body, res);
  out.headers.set('content-security-policy', siteHeaders.csp.join('; '));
  for (const [name, value] of Object.entries(siteHeaders.headers)) out.headers.set(name, value);
  if (contentType) out.headers.set('content-type', contentType);
  out.headers.set('cache-control', PAGE_CACHE);
  out.headers.delete('content-length');
  out.headers.delete('etag');
  return out;
}

const isHtml = (res: Response) =>
  res.ok && (res.headers.get('content-type') ?? '').startsWith('text/html');

/** A file from the built site; the request's other headers are not passed on. */
const asset = (c: Ctx, path: string) =>
  c.env.ASSETS.fetch(new Request(new URL(path, c.req.url), { method: 'GET' }));

export const blogPublicRoutes = new Hono<AppEnv>()
  .get(routes.publicBlogList.path, async (c) => {
    const posts = await publicBlogList(c);
    c.header('cache-control', PAGE_CACHE);
    return c.json(routes.publicBlogList.response.parse({ posts }));
  })

  .get(routes.publicBlogPost.path, validate('param', PublicBlogParams), async (c) => {
    const { slug } = c.req.valid('param');
    const post = BLOG_SLUG_RE.test(slug) ? await publicBlogPost(c, slug) : null;
    if (!post) throw new ApiError(404, 'post_not_found', 'No such post.');
    c.header('cache-control', PAGE_CACHE);
    return c.json(routes.publicBlogPost.response.parse({ post }));
  })

  .get('/blog', async (c) => {
    const posts = await publicBlogList(c);
    if (posts.length === 0) return c.env.ASSETS.fetch(c.req.raw);
    // A plain GET: a browser's If-None-Match would get a 304 for the unchanged file.
    const page = await asset(c, '/blog');
    if (!isHtml(page)) return page;
    return withSiteHeaders(rewriteBlogIndex(page, posts));
  })

  .get('/blog/*', async (c) => {
    const rest = c.req.path.slice('/blog/'.length).replace(/\/+$/, '');
    let slug = '';
    try {
      slug = decodeURIComponent(rest);
    } catch {
      // Not a post address; the static files answer.
    }
    const post = BLOG_SLUG_RE.test(slug) ? await publicBlogPost(c, slug) : null;
    if (!post) return c.env.ASSETS.fetch(c.req.raw);
    const built = await asset(c, '/');
    const shell = isHtml(built)
      ? built
      : new Response(FALLBACK_SHELL, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    return withSiteHeaders(rewritePostPage(shell, post), 'text/html; charset=utf-8');
  })

  .get('/sitemap.xml', async (c) => {
    const [file, posts] = await Promise.all([asset(c, '/sitemap.xml'), publicBlogList(c)]);
    const xml =
      file.ok && (file.headers.get('content-type') ?? '').includes('xml')
        ? await file.text()
        : EMPTY_SITEMAP;
    const res = new Response(mergeSitemap(xml, posts));
    const out = withSiteHeaders(res, 'application/xml; charset=utf-8');
    out.headers.set('cache-control', 'public, max-age=300');
    return out;
  });
