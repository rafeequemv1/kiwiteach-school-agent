import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ROLES } from './roles';

/**
 * Multi-campus management (Settings, Business): operators group schools into
 * businesses and name each business's owners (Admin > Business). An owner
 * sees the business's schools with their people and this month's AI usage,
 * can join one as an admin, and can invite staff to several schools at once.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.uuid();
const Email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const OwnedSchool = z.object({
  id: z.string(),
  name: z.string(),
  /** The owner's own role there, or null when they are not a member. */
  myRole: z.enum(ROLES).nullable(),
  staff: z.number(),
  students: z.number(),
  classes: z.number(),
  openInvites: z.number(),
  /** AI spent this month, in micro-dollars. */
  aiSpentMicros: z.number(),
});
export type OwnedSchool = z.infer<typeof OwnedSchool>;

export const OwnedBusiness = z.object({
  id: z.string(),
  name: z.string(),
  schools: z.array(OwnedSchool),
});
export type OwnedBusiness = z.infer<typeof OwnedBusiness>;

export const MyBusinessesResponse = z.object({ businesses: z.array(OwnedBusiness) });
export const MyBusinessParams = z.object({ businessId: Id });
export const MyBusinessSchoolParams = z.object({ businessId: Id, schoolId: Id });

export const BusinessPerson = z.object({
  userId: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  /** Each school they belong to, with their role there. */
  schools: z.array(z.object({ schoolId: z.string(), role: z.enum(ROLES) })),
});
export const BusinessPeopleResponse = z.object({ people: z.array(BusinessPerson) });

export const BusinessInviteBody = z.strictObject({
  email: Email,
  role: z.enum(['admin', 'teacher']),
  schoolIds: z.array(Id).min(1).max(50),
});
export const BusinessInviteResponse = z.object({
  /** Schools that got the invitation. */
  invited: z.array(z.string()),
  /** Schools where the person is already a member. */
  alreadyMember: z.array(z.string()),
});

// Operators: who owns a business.

export const BusinessOwner = z.object({
  userId: z.string(),
  email: z.string(),
  name: z.string().nullable(),
});
export const BusinessOwnersResponse = z.object({ owners: z.array(BusinessOwner) });
export const AddBusinessOwnerBody = z.strictObject({ email: Email });
export const BusinessOwnerParams = z.object({ businessId: Id, userId: Id });

export const businessOwnerRoutes = {
  myBusinesses: {
    method: 'GET',
    path: '/api/my/businesses',
    response: MyBusinessesResponse,
  },
  myBusinessPeople: {
    method: 'GET',
    path: '/api/my/businesses/:businessId/people',
    response: BusinessPeopleResponse,
  },
  joinBusinessSchool: {
    method: 'POST',
    path: '/api/my/businesses/:businessId/schools/:schoolId/join',
    response: Ok,
  },
  businessInvite: {
    method: 'POST',
    path: '/api/my/businesses/:businessId/invites',
    body: BusinessInviteBody,
    response: BusinessInviteResponse,
  },
  adminBusinessOwners: {
    method: 'GET',
    path: '/api/admin/businesses/:businessId/owners',
    response: BusinessOwnersResponse,
  },
  addAdminBusinessOwner: {
    method: 'POST',
    path: '/api/admin/businesses/:businessId/owners',
    body: AddBusinessOwnerBody,
    response: Ok,
  },
  removeAdminBusinessOwner: {
    method: 'DELETE',
    path: '/api/admin/businesses/:businessId/owners/:userId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
