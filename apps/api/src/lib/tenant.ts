import { type Tx, withTenant } from '@kiwiteach/db';
import { can, type Permission, type Role } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';

type Ctx = Context<AppEnv>;

/** A transaction acting as the signed-in user, outside any school. */
export function asUser<T>(c: Ctx, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const ctx = { userId: c.var.user.id, requestId: c.var.requestId };
  return withTenant(c.var.db(), ctx, (tx) => fn(tx));
}

/**
 * A transaction inside one school. Answers 404 unless the user is an active
 * member (so outsiders cannot tell which schools exist), and 403 when the
 * member's role lacks the permission. Row-level security still applies inside.
 */
export function inSchool<T>(
  c: Ctx,
  schoolId: string,
  permission: Permission,
  fn: (tx: Tx, role: Role) => Promise<T>,
): Promise<T> {
  const ctx = { userId: c.var.user.id, schoolId, requestId: c.var.requestId };
  return withTenant(c.var.db(), ctx, async (tx, { role }) => {
    if (!role) throw new ApiError(404, 'school_not_found', 'School not found.');
    if (!can(role, permission)) {
      throw new ApiError(403, 'forbidden', 'Your role in this school cannot do that.');
    }
    return fn(tx, role);
  });
}
