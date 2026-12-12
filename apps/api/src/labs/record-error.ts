import type { Context } from 'hono';
import type { AppEnv } from '../env';
import type { ApiError } from '../errors';
import { asUser } from '../lib/tenant';
import { errorFields, log } from '../log';

/**
 * Notes a server error of a signed-in user's request in app_errors, for the
 * operators' DB assistant: the code, the route pattern (not the path, so no
 * ids or query strings), the method and the request id. Never throws, and
 * does not hold up the response when the Worker can finish it later.
 */
export function recordServerError(c: Context<AppEnv>, error: ApiError): void {
  const user = c.get('user');
  if (!user) return;
  const work = asUser(c, (db) =>
    db.query
      .insertInto('app_errors')
      .values({
        user_id: user.id,
        status: error.status,
        code: error.code.slice(0, 64),
        method: c.req.method.slice(0, 10),
        route: (c.req.routePath || 'unknown').slice(0, 200),
        request_id: c.get('requestId')?.slice(0, 64) ?? null,
      })
      .execute(),
  ).catch((err: unknown) => log('warn', 'server error not recorded', errorFields(err)));
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    // No execution context (tests): the insert still runs on its own.
  }
}
