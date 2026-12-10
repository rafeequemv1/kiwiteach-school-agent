import * as z from 'zod';
import { ROLES } from './roles';

/**
 * The API contract. Each route is declared once here; the Worker validates
 * input with these schemas and the browser validates responses with them,
 * so the two sides cannot drift apart.
 */

export const Uuid = z.uuid();
export const RoleSchema = z.enum(ROLES);
export const MemberStatusSchema = z.enum(['active', 'invited', 'suspended']);

/** 3 to 48 characters: lowercase letters, digits and inner hyphens. Mirrors the DB check. */
export const SchoolSlug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/, {
    message:
      'Use 3 to 48 lowercase letters, digits or hyphens, starting and ending with a letter or digit',
  });

export const CreateSchoolBody = z.object({
  name: z.string().trim().min(2).max(120),
  slug: SchoolSlug,
});

export const SchoolSummary = z.object({
  id: Uuid,
  name: z.string(),
  slug: z.string(),
  role: RoleSchema,
});

export const MeResponse = z.object({
  user: z.object({
    id: Uuid,
    email: z.string().nullable(),
    displayName: z.string().nullable(),
  }),
  schools: z.array(SchoolSummary),
});

export const SchoolResponse = z.object({ school: SchoolSummary });

export const SchoolParams = z.object({ schoolId: Uuid });

/** Keyset pagination: pass the previous page's `nextCursor` to get the next page. */
export const MembersQuery = z.object({
  role: RoleSchema.optional(),
  limit: z.coerce.number<number>().int().min(1).max(200).default(50),
  cursor: z.string().max(1024).optional(),
});

export const Member = z.object({
  userId: Uuid,
  displayName: z.string().nullable(),
  role: RoleSchema,
  status: MemberStatusSchema,
});

export const MembersResponse = z.object({
  members: z.array(Member),
  nextCursor: z.string().nullable(),
});

export const ErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    /** Field-level problems for `invalid_input`, keyed by field name. */
    details: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export interface RouteSpec {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: `/api/${string}`;
  query?: z.ZodType;
  body?: z.ZodType;
  response: z.ZodType;
}

export const routes = {
  me: { method: 'GET', path: '/api/me', response: MeResponse },
  createSchool: {
    method: 'POST',
    path: '/api/schools',
    body: CreateSchoolBody,
    response: SchoolResponse,
  },
  getSchool: { method: 'GET', path: '/api/schools/:schoolId', response: SchoolResponse },
  listMembers: {
    method: 'GET',
    path: '/api/schools/:schoolId/members',
    query: MembersQuery,
    response: MembersResponse,
  },
} as const satisfies Record<string, RouteSpec>;

export type Routes = typeof routes;
export type ResponseOf<R extends RouteSpec> = z.output<R['response']>;
