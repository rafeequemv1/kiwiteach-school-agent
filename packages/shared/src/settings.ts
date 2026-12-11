import * as z from 'zod';
import type { RouteSpec } from './contract';
import { PlatformRoleSchema } from './review';
import { ROLES } from './roles';

/**
 * Settings (everyone: their profile and schools; owners and admins: their
 * school's members, staff code and AI use) and the platform admin pages
 * (operators: every school's AI allowance and question banks, staff roles).
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.uuid();

// Profile

export const ProfileBody = z.strictObject({ displayName: z.string().trim().min(1).max(120) });
export const SignOutOthersResponse = z.object({ ended: z.number() });

// A school's settings

export const SchoolNameBody = z.strictObject({ name: z.string().trim().min(2).max(120) });
export const MemberParams = z.object({ schoolId: Id, userId: Id });
/** Owners are made at creation and never changed here. */
export const AssignableRole = z.enum(
  ROLES.filter((r) => r !== 'owner') as ['admin', 'teacher', 'student'],
);
export const MemberRoleBody = z.strictObject({ role: AssignableRole });

/** Teachers join a school by typing its staff code in the code box. */
export const StaffCodeResponse = z.object({ code: z.string().nullable() });

export const TeacherUsage = z.object({
  userId: z.string().nullable(),
  displayName: z.string().nullable(),
  questions: z.number(),
  costMicros: z.number(),
});
export const AiUsageResponse = z.object({
  /** YYYY-MM, UTC. */
  month: z.string(),
  limitMicros: z.number(),
  spentMicros: z.number(),
  reservedMicros: z.number(),
  teachers: z.array(TeacherUsage),
});

// Platform admin

export const AdminSchoolsQuery = z.object({
  q: z.string().trim().max(120).optional(),
});
export const AdminSchool = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  createdAt: z.number(),
  members: z.number(),
  limitMicros: z.number(),
  spentMicros: z.number(),
  /** Collections granted on top of the catalog every school has. */
  grants: z.array(z.string()),
  /** The school's plan (decision 0017). */
  plan: z.enum(['starter', 'pro', 'enterprise']).default('starter'),
});
export const AdminSchoolsResponse = z.object({ schools: z.array(AdminSchool) });
export const AdminSchoolParams = z.object({ schoolId: Id });

/** At most US$1,000 a month, in micro-dollars. */
export const MAX_MONTHLY_AI_MICROS = 1_000_000_000;
export const BudgetBody = z.strictObject({
  limitMicros: z.number().int().min(0).max(MAX_MONTHLY_AI_MICROS),
});
export const GrantsBody = z.strictObject({
  kbIds: z.array(z.string().min(1).max(64)).max(50),
});

export const AdminCollection = z.object({
  id: z.string(),
  name: z.string(),
  /** Catalog collections reach every school without a grant. */
  catalog: z.boolean(),
});
export const AdminCollectionsResponse = z.object({ collections: z.array(AdminCollection) });

export const AdminUsersQuery = z.object({
  q: z.string().trim().min(2).max(254),
});
export const AdminUser = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  roles: z.array(PlatformRoleSchema),
});
export const AdminUsersResponse = z.object({ users: z.array(AdminUser) });
export const AdminUserParams = z.object({ userId: Id });
export const UserRolesBody = z.strictObject({
  roles: z.array(PlatformRoleSchema).max(2),
});

export const settingsRoutes = {
  updateProfile: { method: 'PATCH', path: '/api/me', body: ProfileBody, response: Ok },
  signOutOthers: {
    method: 'POST',
    path: '/api/me/sign-out-others',
    response: SignOutOthersResponse,
  },
  renameSchool: {
    method: 'PATCH',
    path: '/api/schools/:schoolId',
    body: SchoolNameBody,
    response: Ok,
  },
  updateMember: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/members/:userId',
    body: MemberRoleBody,
    response: Ok,
  },
  removeMember: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/members/:userId',
    response: Ok,
  },
  leaveSchool: { method: 'POST', path: '/api/schools/:schoolId/leave', response: Ok },
  staffCode: {
    method: 'GET',
    path: '/api/schools/:schoolId/staff-code',
    response: StaffCodeResponse,
  },
  newStaffCode: {
    method: 'POST',
    path: '/api/schools/:schoolId/staff-code',
    response: StaffCodeResponse,
  },
  clearStaffCode: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/staff-code',
    response: StaffCodeResponse,
  },
  aiUsage: {
    method: 'GET',
    path: '/api/schools/:schoolId/ai-usage',
    response: AiUsageResponse,
  },
  adminSchools: {
    method: 'GET',
    path: '/api/admin/schools',
    query: AdminSchoolsQuery,
    response: AdminSchoolsResponse,
  },
  setSchoolBudget: {
    method: 'PATCH',
    path: '/api/admin/schools/:schoolId/budget',
    body: BudgetBody,
    response: Ok,
  },
  setSchoolGrants: {
    method: 'PATCH',
    path: '/api/admin/schools/:schoolId/grants',
    body: GrantsBody,
    response: Ok,
  },
  adminCollections: {
    method: 'GET',
    path: '/api/admin/collections',
    response: AdminCollectionsResponse,
  },
  adminUsers: {
    method: 'GET',
    path: '/api/admin/users',
    query: AdminUsersQuery,
    response: AdminUsersResponse,
  },
  setUserRoles: {
    method: 'PATCH',
    path: '/api/admin/users/:userId/roles',
    body: UserRolesBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
