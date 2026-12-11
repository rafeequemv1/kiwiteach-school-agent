import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Payment webhooks are sent by the provider's servers, not a browser, and are
 * checked by their signature instead (routes/billing.ts). They set no cookie
 * and read none, so an origin check adds nothing.
 */
const SIGNED_WEBHOOKS = new Set(['/api/public/billing/dodo-webhook']);

/**
 * Refuses state-changing requests that a browser sent from another site.
 * SameSite=Lax cookies already stop most cross-site requests; this closes
 * the rest (and same-site subdomains) by checking the Origin header.
 */
export const sameOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (!SAFE_METHODS.has(c.req.method) && !SIGNED_WEBHOOKS.has(c.req.path)) {
    const origin = c.req.header('origin');
    const fetchSite = c.req.header('sec-fetch-site');
    const crossSite = origin ? origin !== c.var.config.appOrigin : fetchSite === 'cross-site';
    if (crossSite) throw new ApiError(403, 'cross_origin', 'Request refused.');
  }
  await next();
});
