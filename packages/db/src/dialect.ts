import {
  type CompiledQuery,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from 'kysely';
import type { D1Like, D1StatementLike } from './d1';

/** D1 refuses `undefined`; SQL has no booleans, so they become 0 and 1. */
export function toD1Value(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

export function prepare(d1: D1Like, query: CompiledQuery): D1StatementLike {
  return d1.prepare(query.sql).bind(...query.parameters.map(toD1Value));
}

class D1Connection implements DatabaseConnection {
  constructor(private readonly d1: D1Like) {}

  async executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    const result = await prepare(this.d1, query).all<R>();
    const changes = result.meta.changes;
    const lastRowId = result.meta.last_row_id;
    return {
      rows: result.results,
      numAffectedRows: changes === undefined ? undefined : BigInt(changes),
      insertId: lastRowId === undefined || lastRowId === 0 ? undefined : BigInt(lastRowId),
    };
  }

  // biome-ignore lint/correctness/useYield: streaming is not supported by D1.
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('D1 does not support streaming queries.');
  }
}

const NO_TRANSACTIONS =
  'D1 has no interactive transactions. Use batch() to run statements atomically.';

class D1Driver implements Driver {
  readonly #connection: D1Connection;
  constructor(d1: D1Like) {
    this.#connection = new D1Connection(d1);
  }
  async init() {}
  async acquireConnection() {
    return this.#connection;
  }
  async beginTransaction(): Promise<void> {
    throw new Error(NO_TRANSACTIONS);
  }
  async commitTransaction(): Promise<void> {
    throw new Error(NO_TRANSACTIONS);
  }
  async rollbackTransaction(): Promise<void> {
    throw new Error(NO_TRANSACTIONS);
  }
  async releaseConnection() {}
  async destroy() {}
}

export class D1Dialect implements Dialect {
  constructor(private readonly d1: D1Like) {}
  createAdapter() {
    return new SqliteAdapter();
  }
  createDriver() {
    return new D1Driver(this.d1);
  }
  createQueryCompiler() {
    return new SqliteQueryCompiler();
  }
  createIntrospector(db: Parameters<Dialect['createIntrospector']>[0]) {
    return new SqliteIntrospector(db);
  }
}
