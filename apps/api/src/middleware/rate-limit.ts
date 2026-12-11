import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { sha256Hex } from '../auth/crypto';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { log } from '../log';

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

let warnedNoIp = false;

/**
 * The limiter key for the caller's address. IPv6 is bucketed by /64, the
 * block one home or school is usually given, so rotating addresses inside it
 * does not reset the limit. Without Cloudflare's header (local dev, tests)
 * every caller shares one bucket; in production that means a request that
 * skipped the edge, so it is logged once.
 */
export function ipKey(c: Context<AppEnv>): string {
  const ip = c.req.header('cf-connecting-ip')?.trim();
  if (!ip) {
    if (c.var.config?.appEnv === 'production' && !warnedNoIp) {
      warnedNoIp = true;
      log('warn', 'rate limit without client ip', { requestId: c.var.requestId });
    }
    return 'ip:unknown';
  }
  return `ip:${ipBucket(ip)}`;
}

/** IPv4 as is (also when mapped into IPv6); IPv6 as its /64 prefix. */
export function ipBucket(ip: string): string {
  const v4 = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip);
  if (v4?.[1]) return v4[1];
  if (!ip.includes(':')) return ip;
  const [head = '', tail = ''] = ip.toLowerCase().split('::');
  const before = head ? head.split(':') : [];
  const after = ip.includes('::') && tail ? tail.split(':') : [];
  const zeros = Array<string>(Math.max(0, 8 - before.length - after.length)).fill('0');
  const groups = [...before, ...zeros, ...after].slice(0, 4);
  return `${groups.map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

type IpLimiter = 'AUTH_LIMITER' | 'GOOGLE_LIMITER' | 'PUBLIC_LIMITER' | 'DEMO_LIMITER';

/**
 * Per-IP limit for routes anyone may call (see wrangler.jsonc): AUTH_LIMITER
 * is a loose flood ceiling for email sign-in, which is also limited per
 * address; GOOGLE_LIMITER for Google sign-in; PUBLIC_LIMITER for the public
 * exam content; DEMO_LIMITER for starting a demo.
 */
export const rateLimitByIp = (binding: IpLimiter) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!(await limit(c.env[binding], ipKey(c)))) tooMany(c);
    await next();
  });

/**
 * Per-email limit for email sign-in, so a school lab behind one address can
 * sign everyone in while no single address can be hammered. The key is a
 * hash, so the limiter never sees the address itself.
 */
export async function limitEmail(
  c: Context<AppEnv>,
  binding: 'EMAIL_START_LIMITER' | 'EMAIL_VERIFY_LIMITER',
  email: string,
): Promise<void> {
  const key = `email:${await sha256Hex(`rate-limit:${email}`)}`;
  if (!(await limit(c.env[binding], key))) tooMany(c);
}
