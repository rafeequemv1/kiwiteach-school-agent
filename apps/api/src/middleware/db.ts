import { createDb, type Db } from '@kiwiteach/db';
import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';

/**
 * One database handle per request, opened on first use. Hyperdrive does the
 * real pooling; Workers cannot share sockets between requests. The handle is
 * closed after the response is sent.
 */
export const database = createMiddleware<AppEnv>(async (c, next) => {
  let db: Db | undefined;
  c.set('db', () => {
    db ??= createDb(c.env.HYPERDRIVE.connectionString);
    return db;
  });
  try {
    await next();
  } finally {
    if (db) c.executionCtx.waitUntil(db.destroy());
  }
});
