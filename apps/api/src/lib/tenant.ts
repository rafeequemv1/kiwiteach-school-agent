import { createDb, type TenantDb } from '@kiwiteach/db';
import { can, type Permission, type PlatformRole, type Role } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv, Bindings } from '../env';
import { ApiError } from '../errors';

type Ctx = Context<AppEnv>;

/**
 * Database access for a visitor who may not be signed in. The id matches no
 * user (ids are UUIDs), so the tenant guard lets it read only the shared,
 * public exam content.
 */
export function asVisitor<T>(c: Ctx, fn: (db: TenantDb) => Promise<T>): Promise<T> {
  return fn(createDb(c.env.DB, { userId: VISITOR }));
}
const VISITOR = 'visitor';

/** Database access as the signed-in user, outside any school. */
export function asUser<T>(c: Ctx, fn: (db: TenantDb) => Promise<T>): Promise<T> {
  return fn(createDb(c.env.DB, { userId: c.var.user.id }));
}

/**
 * Database access inside one school. Answers 404 unless the user is an
 * active member (so outsiders cannot tell which schools exist), and 403 when
 * the member's role lacks the permission. The tenant guard then refuses any
 * query not limited to this school.
 */
export async function inSchool<T>(
  c: Ctx,
  schoolId: string,
  permission: Permission,
  fn: (db: TenantDb, role: Role) => Promise<T>,
): Promise<T> {
  const userId = c.var.user.id;
  const member = await createDb(c.env.DB, { userId })
    .query.selectFrom('memberships')
    .select('role')
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('status', '=', 'active')
    .executeTakeFirst();
  if (!member) throw new ApiError(404, 'school_not_found', 'School not found.');
  if (!can(member.role, permission)) {
    throw new ApiError(403, 'forbidden', 'Your role in this school cannot do that.');
  }
  return fn(createDb(c.env.DB, { userId, schoolId }), member.role);
}

/** Database access for a school this request is creating, under a new id. */
export function forNewSchool<T>(
  c: Ctx,
  schoolId: string,
  fn: (db: TenantDb) => Promise<T>,
): Promise<T> {
  return fn(createDb(c.env.DB, { userId: c.var.user.id, schoolId }));
}

/**
 * Database access inside a school the user is joining with a class code.
 * Call only after the code was found (that is the permission): the guard then
 * limits every query to that school, as for a member.
 */
export function joiningSchool<T>(
  c: Ctx,
  schoolId: string,
  fn: (db: TenantDb) => Promise<T>,
): Promise<T> {
  return fn(createDb(c.env.DB, { userId: c.var.user.id, schoolId }));
}

/** The signed-in user's platform roles (reviewer, operator), read through the guard. */
export async function platformRolesOf(c: Ctx): Promise<PlatformRole[]> {
  const userId = c.var.user.id;
  const rows = await createDb(c.env.DB, { userId })
    .query.selectFrom('platform_roles')
    .select('role')
    .where('user_id', '=', userId)
    .execute();
  return rows.map((r) => r.role);
}

/**
 * Database access as KiwiTeach staff, outside any school. Answers 403 unless
 * the user holds one of `allowed`; the guard then lets the roles they hold
 * read the bank and the review marks (see guard-rules.ts).
 */
export async function asPlatform<T>(
  c: Ctx,
  allowed: readonly PlatformRole[],
  fn: (db: TenantDb, roles: PlatformRole[]) => Promise<T>,
): Promise<T> {
  const roles = await platformRolesOf(c);
  if (!roles.some((r) => allowed.includes(r))) {
    throw new ApiError(403, 'forbidden', 'Only question reviewers can do that.');
  }
  return fn(createDb(c.env.DB, { userId: c.var.user.id, platform: roles }), roles);
}

/**
 * Database access as one user outside a request: for a Durable Object that
 * acts for that user, such as an exam attempt grading itself at its deadline.
 */
export function asUserId<T>(
  env: Bindings,
  userId: string,
  fn: (db: TenantDb) => Promise<T>,
): Promise<T> {
  return fn(createDb(env.DB, { userId }));
}

const BILLING_WEBHOOK = 'billing-webhook';

/**
 * Database access for the payment provider's webhook, after its signature was
 * checked, outside any school: it can only find an event's school by the
 * provider's unguessable ids (guard `secret` columns).
 */
export function asBillingWebhook<T>(env: Bindings, fn: (db: TenantDb) => Promise<T>): Promise<T> {
  return fn(createDb(env.DB, { userId: BILLING_WEBHOOK }));
}

/**
 * Database access for a verified payment event inside the school it belongs
 * to (named in the checkout's metadata, or found with asBillingWebhook).
 */
export function inBillingSchool<T>(
  env: Bindings,
  schoolId: string,
  fn: (db: TenantDb) => Promise<T>,
): Promise<T> {
  return fn(createDb(env.DB, { userId: BILLING_WEBHOOK, schoolId }));
}

/**
 * Database access inside each school `userId` owns, outside a request: for
 * the daily job that deletes ended demos (auth/demo.ts). Ownership is read
 * through the guard first, so the job can reach only that user's schools.
 */
export async function inOwnedSchools(
  env: Bindings,
  userId: string,
  fn: (db: TenantDb, schoolId: string) => Promise<unknown>,
): Promise<void> {
  const owned = await createDb(env.DB, { userId })
    .query.selectFrom('memberships')
    .select('school_id')
    .where('user_id', '=', userId)
    .where('role', '=', 'owner')
    .execute();
  for (const { school_id } of owned) {
    await fn(createDb(env.DB, { userId, schoolId: school_id }), school_id);
  }
}
