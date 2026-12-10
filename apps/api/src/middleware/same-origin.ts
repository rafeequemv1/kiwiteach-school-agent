import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses state-changing requests that a browser sent from another site.
 * SameSite=Lax cookies already stop most cross-site requests; this closes
 * the rest (and same-site subdomains) by checking the Origin header.
 */
export const sameOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (!SAFE_METHODS.has(c.req.method)) {
    const origin = c.req.header('origin');
    const fetchSite = c.req.header('sec-fetch-site');
    const crossSite = origin ? origin !== c.var.config.appOrigin : fetchSite === 'cross-site';
    if (crossSite) throw new ApiError(403, 'cross_origin', 'Request refused.');
  }
  await next();
});
