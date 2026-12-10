import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

/**
 * Per-user limit from the RATE_LIMITER binding (wrangler.jsonc). Keyed by user,
 * not IP: a whole school often shares one IP address. Fails closed: without a
 * working limiter we cannot protect the database or the AI budget.
 */
export const rateLimitByUser = createMiddleware<AppEnv>(async (c, next) => {
  let allowed: boolean;
  try {
    ({ success: allowed } = await c.env.RATE_LIMITER.limit({ key: `user:${c.var.user.id}` }));
  } catch (err) {
    throw new ApiError(503, 'rate_limiter_unavailable', 'Please try again in a moment.', {
      cause: err,
    });
  }
  if (!allowed) {
    c.header('Retry-After', '60');
    throw new ApiError(429, 'rate_limited', 'Too many requests. Please wait a minute.');
  }
  await next();
});
