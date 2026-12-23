import { type Compilable, Kysely } from 'kysely';
import type { D1Like } from './d1';
import { D1Dialect, prepare } from './dialect';
import { TenantGuardPlugin, type TenantScope } from './guard';
import type { AuthDB, DB } from './schema';

export { budgetMonth, type Reservation, reserveAiSpend, settleAiSpend } from './ai-budget';
export { reservePlatformAiSpend, settlePlatformAiSpend } from './ai-budget-platform';
export { constraintOf, type D1Like } from './d1';
export { checkTenantQuery, type PlatformRole, TenantGuardError, type TenantScope } from './guard';
export { RULES } from './guard-rules';
export type * from './schema';
export { TABLE_COLUMNS, UNREACHABLE_TABLES, VIEWS } from './schema';
export type * from './schema-access';
export type * from './schema-ai-chat';
export type * from './schema-ai-outputs';
export type * from './schema-billing';
export type * from './schema-figures';
export type * from './schema-materials';
export type * from './schema-online-exams';
export type * from './schema-people';
export type * from './schema-platform';
export type * from './schema-practice';
export type * from './schema-quality';
export type * from './schema-question-bank';
export type * from './schema-question-store';
export { VIRTUAL_TABLES } from './schema-question-store';
export type * from './schema-syllabus';

export interface Db<T = DB> {
  /** Kysely query builder. For `DB`, every query passes the tenant guard. */
  readonly query: Kysely<T>;
  /**
   * Runs the queries as one atomic D1 batch: all succeed or none apply.
   * Returns each statement's rows, in order.
   */
  batch(queries: readonly Compilable<unknown>[]): Promise<unknown[][]>;
}

function wrap<T>(d1: D1Like, query: Kysely<T>): Db<T> {
  return {
    query,
    async batch(queries) {
      if (queries.length === 0) return [];
      const results = await d1.batch(queries.map((q) => prepare(d1, q.compile())));
      return results.map((r) => r.results);
    },
  };
}

export interface TenantDb extends Db<DB> {
  readonly scope: Readonly<TenantScope>;
}

/** The API's database handle, limited by the tenant guard to one user and maybe one school. */
export function createDb(d1: D1Like, scope: TenantScope): TenantDb {
  const frozen = Object.freeze({ ...scope });
  const query = new Kysely<DB>({
    dialect: new D1Dialect(d1),
    plugins: [new TenantGuardPlugin(frozen)],
  });
  return { ...wrap(d1, query), scope: frozen };
}

/**
 * Unguarded access to the sign-in tables. Only the API's auth code may call
 * this (scripts/check-boundaries.mjs enforces it).
 */
export function createAuthDb(d1: D1Like): Db<AuthDB> {
  return wrap(d1, new Kysely<AuthDB>({ dialect: new D1Dialect(d1) }));
}
