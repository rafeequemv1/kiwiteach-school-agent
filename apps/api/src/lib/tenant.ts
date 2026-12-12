import { createDb, type TenantDb } from '@kiwiteach/db';
import {
  can,
  effectivePermissions,
  isPermission,
  type Permission,
  type PlatformRole,
  type Role,
} from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv, Bindings } from '../env';
import { ApiError } from '../errors';
import { cached, forget } from '../platform/cache';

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
 * neither the member's role nor their custom role (lib/permissions.ts) grants
 * the permission. The tenant guard then refuses any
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
  if (!(await allowed(c, member.role, permission))) {
    throw new ApiError(403, 'forbidden', 'Your role in this school cannot do that.');
  }
  return fn(createDb(c.env.DB, { userId, schoolId }), member.role);
}

/**
 * Permission checks: the built-in school roles (in code, roles.ts) first,
 * then the custom role an operator gave the person (Admin > Roles &
 * permissions). The custom grants are read only when the built-in role says
 * no, so most requests pay nothing, and kept for a short while per isolate.
 */

const TTL_MS = 30_000;
const key = (userId: string) => `custom-grants:${userId}`;
const known = new Set<string>();

/** The permissions a user's custom role grants (empty without one). */
export function customGrantsOf(c: Context<AppEnv>, userId: string): Promise<Set<Permission>> {
  known.add(userId);
  return cached(key(userId), TTL_MS, async () => {
    const db = createDb(c.env.DB, { userId });
    const assigned = await db.query
      .selectFrom('user_custom_roles')
      .select('role_id')
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (!assigned) return new Set<Permission>();
    const rows = await db.query
      .selectFrom('custom_role_grants')
      .select('permission')
      .where('role_id', '=', assigned.role_id)
      .execute();
    return new Set(rows.map((r) => r.permission).filter(isPermission));
  });
}

/** Whether the signed-in user, holding `role` in a school, may do `permission` there. */
export async function allowed(
  c: Context<AppEnv>,
  role: unknown,
  permission: Permission,
): Promise<boolean> {
  if (can(role, permission)) return true;
  return (await customGrantsOf(c, c.var.user.id)).has(permission);
}

/** Everything the signed-in user, holding `role` in a school, may do there (the same rule as allowed()). */
export async function permissionsOf(c: Context<AppEnv>, role: unknown): Promise<Set<Permission>> {
  return new Set(effectivePermissions(role, await customGrantsOf(c, c.var.user.id)));
}

/** Forgets cached grants after an operator changes roles (other isolates expire in TTL_MS). */
export function forgetCustomGrants(userId?: string): void {
  if (userId) {
    forget(key(userId));
    return;
  }
  for (const id of known) forget(key(id));
  known.clear();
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

/**
 * Database access as KiwiTeach staff outside a request: for a background job
 * (jobs/runner.ts) that acts for the operator who started it. Their platform
 * roles are read again each time, so a job stops when the role is taken away.
 */
export async function asPlatformUserId<T>(
  env: Bindings,
  userId: string,
  allowed: readonly PlatformRole[],
  fn: (db: TenantDb) => Promise<T>,
): Promise<T> {
  const rows = await createDb(env.DB, { userId })
    .query.selectFrom('platform_roles')
    .select('role')
    .where('user_id', '=', userId)
    .execute();
  const roles = rows.map((r) => r.role);
  if (!roles.some((r) => allowed.includes(r))) {
    throw new ApiError(403, 'forbidden', 'Only operators can do that.');
  }
  return fn(createDb(env.DB, { userId, platform: roles }));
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

const TOKEN_LOOKUP = 'access-token-lookup';

/**
 * Database access for the MCP endpoint before it knows who is calling: the
 * scope matches no user, so the guard lets it read only an access token
 * pinned by its hash (guard `secret` columns).
 */
export function asTokenLookup<T>(env: Bindings, fn: (db: TenantDb) => Promise<T>): Promise<T> {
  return fn(createDb(env.DB, { userId: TOKEN_LOOKUP }));
}

/**
 * Database access inside each school of a business the signed-in user owns
 * (business_owners, set by operators). Ownership and the business's schools
 * are read through the guard first; each school then gets a database limited
 * to it, as for a member. Answers 404 to anyone who does not own the business.
 * `only` limits it to some of those schools (404 if one is not in it).
 */
export async function inBusinessSchools<T>(
  c: Ctx,
  businessId: string,
  fn: (db: TenantDb, schoolId: string) => Promise<T>,
  only?: readonly string[],
): Promise<{ schoolId: string; value: T }[]> {
  const userId = c.var.user.id;
  const db = createDb(c.env.DB, { userId });
  const owner = await db.query
    .selectFrom('business_owners')
    .select('business_id')
    .where('user_id', '=', userId)
    .where('business_id', '=', businessId)
    .executeTakeFirst();
  if (!owner) throw new ApiError(404, 'business_not_found', 'Business not found.');
  const rows = await db.query
    .selectFrom('business_owners as o')
    .innerJoin('school_businesses as sb', 'sb.business_id', 'o.business_id')
    .select('sb.school_id')
    .where('o.user_id', '=', userId)
    .where('o.business_id', '=', businessId)
    .execute();
  const schools = rows.map((r) => r.school_id);
  if (only?.some((id) => !schools.includes(id))) {
    throw new ApiError(404, 'school_not_found', 'School not found.');
  }
  const out: { schoolId: string; value: T }[] = [];
  for (const schoolId of only ?? schools) {
    out.push({ schoolId, value: await fn(createDb(c.env.DB, { userId, schoolId }), schoolId) });
  }
  return out;
}
