import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ONBOARDING_CLASSES, ONBOARDING_EXAMS, ONBOARDING_SUBJECTS } from './onboarding';
import { PlatformRoleSchema } from './platform-roles';
import { PERMISSION_KEYS, type Permission, ROLES } from './roles';

/**
 * People & access for operators: every account (Admin > Users), custom roles
 * and their permission grants (Admin > Roles & permissions), and businesses
 * that group schools with each school's classes and members (Admin > Business).
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.uuid();

export const PermissionSchema = z.enum(PERMISSION_KEYS as [Permission, ...Permission[]]);

// Users

export const ACCOUNTS_PAGE = 50;
export const ACCOUNT_FILTERS = ['all', 'teacher', 'student', 'staff', 'suspended'] as const;
export type AccountFilter = (typeof ACCOUNT_FILTERS)[number];
export const AdminAccountsQuery = z.object({
  q: z.string().trim().max(254).optional(),
  filter: z.enum(ACCOUNT_FILTERS).default('all'),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export const AdminAccount = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  /** Null until they choose teacher or student. */
  accountType: z.enum(['teacher', 'student']).nullable(),
  createdAt: z.number(),
  /** Last use, to about a day; null when no sign-in is open any more. */
  lastSeenAt: z.number().nullable(),
  /** How they can sign in: an email code always, Google when linked. */
  signIn: z.array(z.enum(['email', 'google'])),
  platformRoles: z.array(PlatformRoleSchema),
  customRoleId: z.string().nullable(),
  suspendedAt: z.number().nullable(),
  suspendReason: z.string().nullable(),
  /** What they told us when they joined (onboarding.ts); null when they have not been asked. */
  answers: z
    .object({
      exams: z.array(z.enum(ONBOARDING_EXAMS)),
      targetYear: z.number().nullable(),
      classes: z.array(z.enum(ONBOARDING_CLASSES)),
      subjects: z.array(z.enum(ONBOARDING_SUBJECTS)),
    })
    .nullable(),
  schools: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      role: z.enum(ROLES),
      status: z.string(),
    }),
  ),
});
export const AdminAccountsResponse = z.object({
  accounts: z.array(AdminAccount),
  total: z.number(),
  nextOffset: z.number().nullable(),
});
/** How many days of signups the Users page can show. */
export const SIGNUP_DAYS = 90;
export const UserStatsResponse = z.object({
  total: z.number(),
  teachers: z.number(),
  students: z.number(),
  /** People who used the site in the last 7 days and are still signed in. */
  activeWeek: z.number(),
  /** One entry per day (India time), oldest first, ending today. */
  days: z.array(z.object({ date: z.string(), count: z.number() })),
});
export type UserStatsResponse = z.infer<typeof UserStatsResponse>;
export const AccountParams = z.object({ userId: Id });
export const AccountCustomRoleBody = z.strictObject({ roleId: Id.nullable() });
export const SuspendBody = z.strictObject({
  suspended: z.boolean(),
  reason: z.string().trim().min(1).max(300).optional(),
});

// Roles & permissions

export const CustomRole = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  permissions: z.array(PermissionSchema),
  members: z.number(),
});
export const CustomRolesResponse = z.object({ roles: z.array(CustomRole) });
export const CustomRoleBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).nullable(),
});
export const CustomRoleCreated = z.object({ id: z.string() });
export const CustomRoleParams = z.object({ roleId: Id });
export const CustomRoleGrantsBody = z.strictObject({
  permissions: z.array(PermissionSchema).max(PERMISSION_KEYS.length),
});

/** Admin > Roles & permissions > Manage members: who holds a built-in or custom role. */
export const RoleMembersQuery = z.object({
  /** A built-in school role, or a custom role's id. */
  role: z.union([z.enum(ROLES), Id]),
  q: z.string().trim().max(254).optional(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export const RoleMember = z.object({
  userId: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  createdAt: z.number(),
  /** Built-in role: the schools where they hold it. Custom role: every school they are in. */
  schools: z.array(z.object({ id: z.string(), name: z.string(), status: z.string() })),
});
export const RoleMembersResponse = z.object({
  members: z.array(RoleMember),
  total: z.number(),
  nextOffset: z.number().nullable(),
});

// Business

export const Business = z.object({
  id: z.string(),
  name: z.string(),
  schoolIds: z.array(z.string()),
});
export const BusinessesResponse = z.object({ businesses: z.array(Business) });
export const BusinessBody = z.strictObject({ name: z.string().trim().min(1).max(120) });
export const BusinessParams = z.object({ businessId: Id });
export const SchoolBusinessBody = z.strictObject({ businessId: Id.nullable() });
export const AdminSchoolDetail = z.object({
  businessId: z.string().nullable(),
  classes: z.array(z.object({ id: z.string(), name: z.string(), students: z.number() })),
  members: z.array(
    z.object({
      userId: z.string(),
      email: z.string(),
      displayName: z.string().nullable(),
      role: z.enum(ROLES),
      status: z.string(),
    }),
  ),
  /** Roster entries not in any class. */
  unassignedStudents: z.number(),
});

export const peopleRoutes = {
  adminAccounts: {
    method: 'GET',
    path: '/api/admin/accounts',
    query: AdminAccountsQuery,
    response: AdminAccountsResponse,
  },
  userStats: {
    method: 'GET',
    path: '/api/admin/user-stats',
    response: UserStatsResponse,
  },
  setAccountCustomRole: {
    method: 'PATCH',
    path: '/api/admin/accounts/:userId/custom-role',
    body: AccountCustomRoleBody,
    response: Ok,
  },
  suspendAccount: {
    method: 'PATCH',
    path: '/api/admin/accounts/:userId/suspension',
    body: SuspendBody,
    response: Ok,
  },
  customRoles: {
    method: 'GET',
    path: '/api/admin/custom-roles',
    response: CustomRolesResponse,
  },
  createCustomRole: {
    method: 'POST',
    path: '/api/admin/custom-roles',
    body: CustomRoleBody,
    response: CustomRoleCreated,
  },
  updateCustomRole: {
    method: 'PATCH',
    path: '/api/admin/custom-roles/:roleId',
    body: CustomRoleBody,
    response: Ok,
  },
  deleteCustomRole: {
    method: 'DELETE',
    path: '/api/admin/custom-roles/:roleId',
    response: Ok,
  },
  setCustomRoleGrants: {
    method: 'PATCH',
    path: '/api/admin/custom-roles/:roleId/grants',
    body: CustomRoleGrantsBody,
    response: Ok,
  },
  roleMembers: {
    method: 'GET',
    path: '/api/admin/role-members',
    query: RoleMembersQuery,
    response: RoleMembersResponse,
  },
  businesses: {
    method: 'GET',
    path: '/api/admin/businesses',
    response: BusinessesResponse,
  },
  createBusiness: {
    method: 'POST',
    path: '/api/admin/businesses',
    body: BusinessBody,
    response: CustomRoleCreated,
  },
  renameBusiness: {
    method: 'PATCH',
    path: '/api/admin/businesses/:businessId',
    body: BusinessBody,
    response: Ok,
  },
  deleteBusiness: {
    method: 'DELETE',
    path: '/api/admin/businesses/:businessId',
    response: Ok,
  },
  adminSchoolDetail: {
    method: 'GET',
    path: '/api/admin/schools/:schoolId/detail',
    response: AdminSchoolDetail,
  },
  setSchoolBusiness: {
    method: 'PATCH',
    path: '/api/admin/schools/:schoolId/business',
    body: SchoolBusinessBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
