import { createMiddleware } from 'hono/factory';
import { readConfig } from '../config';
import type { AppEnv } from '../env';

/**
 * Pages the Worker serves (the app) on an old address — the bare
 * domain or the workers.dev address — move to the main address (APP_URL), so
 * sign-in cookies and the same-origin check see one origin. API calls are left
 * alone: they come from pages already on the main address. Static site pages
 * on the bare domain are redirected by a Cloudflare redirect rule instead.
 */
export function oldHost(requestHost: string, appHost: string): boolean {
  if (requestHost === appHost) return false;
  const bare = appHost.replace(/^www\./, '');
  return requestHost === bare || requestHost.endsWith('.workers.dev');
}

export const canonicalHost = createMiddleware<AppEnv>(async (c, next) => {
  const method = c.req.method;
  const url = new URL(c.req.url);
  if ((method === 'GET' || method === 'HEAD') && !url.pathname.startsWith('/api/')) {
    const app = new URL(readConfig(c.env).appUrl);
    if (oldHost(url.host, app.host)) {
      return c.redirect(`${app.origin}${url.pathname}${url.search}`, 301);
    }
    // Page addresses have no trailing slash (/neet/pyq, not /neet/pyq/): a slash
    // moves for good to the page, rather than missing the page's route.
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      return c.redirect(`${url.pathname.replace(/\/+$/, '') || '/'}${url.search}`, 301);
    }
  }
  await next();
});
