import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Piqo signup attribution (migration 0076): new accounts keep the Piqo
 * visitor id their browser carried at sign-up. The old app left it in the
 * Supabase user's metadata for Piqo's Supabase integration to read; D1 has no
 * such integration, so operators read it here (newest first) and match it to
 * Piqo's visitor journeys.
 */
export const SIGNUP_ATTRIBUTION_PAGE = 200;

export const SignupAttributionQuery = z.object({
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

export const SignupAttributionResponse = z.object({
  signups: z.array(
    z.object({
      userId: z.string(),
      email: z.string(),
      createdAt: z.number(),
      piqoVisitorId: z.string(),
    }),
  ),
  nextOffset: z.number().nullable(),
});

export const signupAttributionRoutes = {
  adminSignupAttribution: {
    method: 'GET',
    path: '/api/admin/signup-attribution',
    query: SignupAttributionQuery,
    response: SignupAttributionResponse,
  },
} as const satisfies Record<string, RouteSpec>;
