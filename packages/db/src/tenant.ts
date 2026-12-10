import { sql, type Transaction } from 'kysely';
import type { Db } from './client';
import type { AppMemberRole, DB } from './schema.gen';

export type Tx = Transaction<DB>;
export type MemberRole = AppMemberRole;

export interface TenantContext {
  /** Verified sign-in user id (JWT `sub`). */
  userId: string;
  /** The school this request acts in. Leave out for user-level calls such as /api/me. */
  schoolId?: string | null;
  /** Stored on audit and usage rows written in this transaction. */
  requestId?: string | null;
}

export interface TenantScope {
  /** The user's role in `schoolId`; null without a school or without an active membership. */
  role: MemberRole | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The only way request code reaches the database. Opens a transaction whose
 * first statement, app.set_context(), sets the user, school and request id for
 * row-level security. They last only for this transaction, so a pooled
 * connection cannot carry them into someone else's request. The same statement
 * returns the user's role in the school, so permission checks cost no extra
 * round trip.
 */
export function withTenant<T>(
  db: Db,
  ctx: TenantContext,
  fn: (tx: Tx, scope: TenantScope) => Promise<T>,
): Promise<T> {
  if (!UUID.test(ctx.userId)) throw new Error('withTenant: userId must be a UUID');
  if (ctx.schoolId && !UUID.test(ctx.schoolId))
    throw new Error('withTenant: schoolId must be a UUID');

  return db.transaction().execute(async (tx) => {
    const { rows } = await sql<TenantScope>`select app.set_context(
      ${ctx.userId}::uuid, ${ctx.schoolId || null}::uuid, ${ctx.requestId ?? null}::text
    ) as role`.execute(tx);
    return fn(tx, { role: rows[0]?.role ?? null });
  });
}
