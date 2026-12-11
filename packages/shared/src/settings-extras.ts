import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * More school settings: email invitations, suspending members, branding,
 * the audit log and deleting a school; and more operator pages: platform
 * totals and mock test publishing.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.uuid();
const Email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const InviteRole = z.enum(['admin', 'teacher', 'student']);
export const MemberStatusBody = z.strictObject({ status: z.enum(['active', 'suspended']) });

export const InviteBody = z.strictObject({ email: Email, role: InviteRole });
export const CancelInviteBody = z.strictObject({ email: Email });
export const SchoolInvite = z.object({
  email: z.string(),
  role: InviteRole,
  createdAt: z.number(),
  expiresAt: z.number(),
});
export const SchoolInvitesResponse = z.object({ invites: z.array(SchoolInvite) });
export const InviteResponse = z.object({
  /** False when the email could not be sent; the invitation still stands. */
  emailed: z.boolean(),
});

export const MyInvite = z.object({
  schoolId: z.string(),
  schoolName: z.string(),
  role: InviteRole,
  invitedBy: z.string().nullable(),
});
export const MyInvitesResponse = z.object({ invites: z.array(MyInvite) });
export const InviteParams = z.object({ schoolId: Id });

/** Lowercase #rrggbb. */
export const BrandColor = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/);
export const BrandingBody = z.strictObject({ brandColor: BrandColor.nullable() });
export const LOGO_MAX_BYTES = 512 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const SCHOOL_LOGO_PATH = '/api/schools/:schoolId/logo';

export const DeleteSchoolBody = z.strictObject({ slug: z.string().trim().toLowerCase().max(48) });

export const AuditQuery = z.object({ before: z.coerce.number<number>().int().min(1).optional() });
export const AuditEntry = z.object({
  id: z.number(),
  action: z.string(),
  actorName: z.string().nullable(),
  target: z.string().nullable(),
  meta: z.string().nullable(),
  createdAt: z.number(),
});
export const AuditResponse = z.object({
  entries: z.array(AuditEntry),
  /** Pass as `before` for older entries. */
  next: z.number().nullable(),
});

export const AdminOverviewResponse = z.object({
  users: z.number(),
  teachers: z.number(),
  students: z.number(),
  schools: z.number(),
  newUsers7d: z.number(),
  mockAttempts7d: z.number(),
  aiSpentMicros: z.number(),
  month: z.string(),
});

export const AdminMockTest = z.object({
  id: z.string(),
  title: z.string(),
  group: z.string(),
  questionCount: z.number(),
  published: z.boolean(),
  free: z.boolean(),
  attempts: z.number(),
});
export const AdminMockTestsResponse = z.object({ tests: z.array(AdminMockTest) });
export const AdminMockTestParams = z.object({ testId: Id });
export const AdminMockTestBody = z
  .strictObject({ published: z.boolean().optional(), free: z.boolean().optional() })
  .refine((b) => b.published !== undefined || b.free !== undefined);

export const settingsExtraRoutes = {
  setMemberStatus: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/members/:userId/status',
    body: MemberStatusBody,
    response: Ok,
  },
  schoolInvites: {
    method: 'GET',
    path: '/api/schools/:schoolId/invites',
    response: SchoolInvitesResponse,
  },
  invite: {
    method: 'POST',
    path: '/api/schools/:schoolId/invites',
    body: InviteBody,
    response: InviteResponse,
  },
  cancelInvite: {
    method: 'POST',
    path: '/api/schools/:schoolId/invites/cancel',
    body: CancelInviteBody,
    response: Ok,
  },
  myInvites: { method: 'GET', path: '/api/invites', response: MyInvitesResponse },
  acceptInvite: { method: 'POST', path: '/api/invites/:schoolId/accept', response: Ok },
  declineInvite: { method: 'POST', path: '/api/invites/:schoolId/decline', response: Ok },
  setBranding: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/branding',
    body: BrandingBody,
    response: Ok,
  },
  removeLogo: { method: 'DELETE', path: SCHOOL_LOGO_PATH, response: Ok },
  deleteSchool: {
    method: 'POST',
    path: '/api/schools/:schoolId/delete',
    body: DeleteSchoolBody,
    response: Ok,
  },
  auditLog: {
    method: 'GET',
    path: '/api/schools/:schoolId/audit',
    query: AuditQuery,
    response: AuditResponse,
  },
  adminOverview: { method: 'GET', path: '/api/admin/overview', response: AdminOverviewResponse },
  adminMockTests: {
    method: 'GET',
    path: '/api/admin/mock-tests',
    response: AdminMockTestsResponse,
  },
  setAdminMockTest: {
    method: 'PATCH',
    path: '/api/admin/mock-tests/:testId',
    body: AdminMockTestBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
