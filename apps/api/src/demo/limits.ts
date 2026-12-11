import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

/**
 * What a demo account may not do (decision 0018). Inside its own sample
 * school it can do almost anything; it may not reach outside it: send email
 * invitations, look up or use class and exam codes (which name real
 * schools), make or leave schools, upload files, start a paid plan, or change its account type.
 */
const BLOCKED: readonly { methods: 'writes' | 'all'; path: RegExp }[] = [
  { methods: 'writes', path: /^\/api\/schools\/?$/ },
  { methods: 'writes', path: /^\/api\/schools\/[^/]+\/(invites|logo|delete|leave|billing)(\/|$)/ },
  { methods: 'all', path: /^\/api\/codes(\/|$)/ },
  { methods: 'all', path: /^\/api\/online-tests(\/|$)/ },
  { methods: 'writes', path: /^\/api\/invites(\/|$)/ },
  { methods: 'writes', path: /^\/api\/me\/account-type$/ },
];

export function blockedForDemo(method: string, path: string): boolean {
  const write = method !== 'GET' && method !== 'HEAD';
  return BLOCKED.some((b) => (b.methods === 'all' || write) && b.path.test(path));
}

/** After requireSession: refuses the routes above for demo accounts. */
export const demoLimits = createMiddleware<AppEnv>(async (c, next) => {
  if (c.var.user.demoExpiresAt !== null && blockedForDemo(c.req.method, c.req.path)) {
    throw new ApiError(403, 'demo_blocked', 'That is not part of the demo. Sign up to use it.');
  }
  await next();
});
