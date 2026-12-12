import * as z from 'zod';
import type { RouteSpec } from './contract';
import { PlatformRoleSchema } from './review';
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
export const AdminAccountsQuery = z.object({
  q: z.string().trim().max(254).optional(),
  filter: z.enum(['all', 'staff', 'suspended']).default('all'),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export const AdminAccount = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string().nullable(),
  createdAt: z.number(),
  /** How they can sign in: an email code always, Google when linked. */
  signIn: z.array(z.enum(['email', 'google'])),
  platformRoles: z.array(PlatformRoleSchema),
  customRoleId: z.string().nullable(),
  suspendedAt: z.number().nullable(),
  suspendReason: z.string().nullable(),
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
