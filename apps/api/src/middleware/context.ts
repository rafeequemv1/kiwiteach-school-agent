import { createMiddleware } from 'hono/factory';
import { readConfig } from '../config';
import type { AppEnv } from '../env';

/** Every API request gets an id, a no-store cache policy and checked settings. */
export const requestContext = createMiddleware<AppEnv>(async (c, next) => {
  // Our own id rather than a client-supplied one, so log lines cannot be spoofed.
  const requestId = crypto.randomUUID();
  c.set('requestId', requestId);
  c.header('X-Request-Id', requestId);
  // API responses are per-user; no browser or proxy may keep them.
  c.header('Cache-Control', 'no-store');
  c.set('config', readConfig(c.env));
  await next();
});
