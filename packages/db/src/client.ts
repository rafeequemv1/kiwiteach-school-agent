import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { DB } from './schema.gen';

export type Db = Kysely<DB>;

export interface DbOptions {
  /** Connections this handle may open at once. Workers allow 6 open sockets per request. */
  maxConnections?: number;
  /** Called when an idle connection fails, for example because the database restarted. */
  onIdleError?: (err: Error) => void;
}

/**
 * One Kysely instance per request on Workers (Hyperdrive does the real
 * pooling), or one per process in Node scripts and tests. Call destroy() when done.
 */
export function createDb(connectionString: string, options: DbOptions = {}): Db {
  const pool = new pg.Pool({ connectionString, max: options.maxConnections ?? 3 });
  const onIdleError = options.onIdleError ?? logIdleError;

  // pg-pool re-emits idle-connection errors on the pool, and an 'error' event
  // with no listener throws. Closing the pool raises one on Workers too (the
  // socket's read loop ends with "This socket has been closed"); that one is expected.
  pool.on('error', (err) => {
    if (!pool.ending) onIdleError(err);
  });
  // A connection that fails mid-query already rejects that query; this listener
  // stops the same failure from also being thrown as an unhandled 'error' event.
  pool.on('connect', (client) => {
    client.on('error', () => {});
  });

  return new Kysely<DB>({ dialect: new PostgresDialect({ pool }) });
}

function logIdleError(err: Error): void {
  const line = { level: 'error', msg: 'idle database connection failed', error: err.message };
  console.error(JSON.stringify(line));
}
