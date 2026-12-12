import type { TenantDb } from '@kiwiteach/db';
import { DEFAULT_PLAN, type Plan, type PlanFlags } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { planFor } from './tiers';

/**
 * Enforcing a school's plan (decision 0017): its staff and student seats and
 * its feature flags. Checked where people or features are added, never on
 * what a school already has: a school over its seats after a downgrade keeps
 * everyone, it just cannot add more until it upgrades or makes room.
 */

const STAFF_ROLES = ['owner', 'admin', 'teacher'] as const;
const now = () => Math.floor(Date.now() / 1000);

export const isStaffRole = (role: string) => (STAFF_ROLES as readonly string[]).includes(role);

/** The school's plan (no row: the default plan), with the tier's current limits and flags. */
export async function planOfSchool(db: TenantDb, schoolId: string): Promise<Plan> {
  const row = await db.query
    .selectFrom('school_plans')
    .select('plan_key')
    .where('school_id', '=', schoolId)
    .executeTakeFirst();
  return planFor(db, row?.plan_key ?? DEFAULT_PLAN);
}

/** Active owners, admins and teachers. */
export async function staffCount(db: TenantDb, schoolId: string): Promise<number> {
  const row = await db.query
    .selectFrom('memberships')
    .select(({ fn }) => fn.countAll<number>().as('n'))
    .where('school_id', '=', schoolId)
    .where('status', '=', 'active')
    .where('role', 'in', STAFF_ROLES)
    .executeTakeFirst();
  return Number(row?.n ?? 0);
}

/** Students on the roster. */
export async function studentCount(db: TenantDb, schoolId: string): Promise<number> {
  const row = await db.query
    .selectFrom('school_students')
    .select(({ fn }) => fn.countAll<number>().as('n'))
    .where('school_id', '=', schoolId)
    .executeTakeFirst();
  return Number(row?.n ?? 0);
}

/** Open invitations for staff roles, which hold a seat until accepted or expired. */
async function pendingStaffInvites(db: TenantDb, schoolId: string, except?: string) {
  let q = db.query
    .selectFrom('school_invites')
    .select(({ fn }) => fn.countAll<number>().as('n'))
    .where('school_id', '=', schoolId)
    .where('role', 'in', ['admin', 'teacher'])
    .where('expires_at', '>', now());
  if (except) q = q.where('email', '!=', except);
  const row = await q.executeTakeFirst();
  return Number(row?.n ?? 0);
}

const staffFull = (plan: Plan) =>
  new ApiError(
    409,
    'staff_seats_full',
    `This school's ${plan.title} plan has ${plan.limits.staffSeats} staff seats, all in use. Upgrade the plan in Settings > Plan & billing, or remove someone first.`,
    { details: { limit: [String(plan.limits.staffSeats)] } },
  );

/**
 * Refuses (409 staff_seats_full) adding `adding` staff when the plan's seats
 * are used. With `invites`, open staff invitations count as used seats (an
 * invitation being re-sent to `email` is not counted twice).
 */
export async function requireStaffSeats(
  db: TenantDb,
  schoolId: string,
  {
    adding = 1,
    invites = false,
    email,
  }: { adding?: number; invites?: boolean; email?: string } = {},
) {
  const plan = await planOfSchool(db, schoolId);
  const used =
    (await staffCount(db, schoolId)) +
    (invites ? await pendingStaffInvites(db, schoolId, email) : 0);
  if (used + adding > plan.limits.staffSeats) throw staffFull(plan);
}

/** Refuses (409 student_seats_full) adding `adding` students past the plan's student seats. */
export async function requireStudentSeats(db: TenantDb, schoolId: string, adding = 1) {
  if (adding <= 0) return;
  const plan = await planOfSchool(db, schoolId);
  const used = await studentCount(db, schoolId);
  if (used + adding > plan.limits.studentSeats) {
    const left = Math.max(0, plan.limits.studentSeats - used);
    throw new ApiError(
      409,
      'student_seats_full',
      `This school's ${plan.title} plan has ${plan.limits.studentSeats} student seats and ${left} left. Upgrade the plan in Settings > Plan & billing, or remove students first.`,
      { details: { limit: [String(plan.limits.studentSeats)], left: [String(left)] } },
    );
  }
}

/** Refuses (403 plan_feature) a feature the school's plan does not include. */
export async function requireFeature(db: TenantDb, schoolId: string, flag: keyof PlanFlags) {
  const plan = await planOfSchool(db, schoolId);
  if (!plan.flags[flag]) {
    throw new ApiError(
      403,
      'plan_feature',
      `This school's ${plan.title} plan does not include this. Upgrade the plan in Settings > Plan & billing.`,
      { details: { feature: [flag] } },
    );
  }
}
