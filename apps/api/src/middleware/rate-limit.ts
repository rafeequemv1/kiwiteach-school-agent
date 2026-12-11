import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

export async function limit(binding: RateLimit, key: string): Promise<boolean> {
  try {
    return (await binding.limit({ key })).success;
  } catch (err) {
    // Fail closed: without a working limiter we cannot protect sign-in, the database or the AI budget.
    throw new ApiError(503, 'rate_limiter_unavailable', 'Please try again in a moment.', {
      cause: err,
    });
  }
}

export function tooMany(c: { header(name: string, value: string): void }): never {
  c.header('Retry-After', '60');
  throw new ApiError(429, 'rate_limited', 'Too many requests. Please wait a minute.');
}

/**
 * Per-user limit (RATE_LIMITER in wrangler.jsonc). Keyed by user, not IP:
 * a whole school often shares one IP address.
 */
export const rateLimitByUser = createMiddleware<AppEnv>(async (c, next) => {
  if (!(await limit(c.env.RATE_LIMITER, `user:${c.var.user.id}`))) tooMany(c);
  await next();
});

/**
 * Per-IP limit for routes anyone may call: AUTH_LIMITER for sign-in,
 * PUBLIC_LIMITER for the public exam content (see wrangler.jsonc).
 */
export const rateLimitByIp = (binding: 'AUTH_LIMITER' | 'PUBLIC_LIMITER') =>
  createMiddleware<AppEnv>(async (c, next) => {
    const ip = c.req.header('cf-connecting-ip') ?? 'unknown';
    if (!(await limit(c.env[binding], `ip:${ip}`))) tooMany(c);
    await next();
  });
