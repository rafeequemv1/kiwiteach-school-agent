import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Demo mode: a prospective school tries the dashboard without signing up.
 * Starting a demo makes a throwaway account and school with sample data and
 * signs this browser in to it for 24 hours (decision 0018).
 */

/** Demo accounts' emails end with this; no one can receive mail there. */
export const DEMO_EMAIL_DOMAIN = 'demo.kiwiteach.invalid';
/** How long a demo lasts, in seconds. */
export const DEMO_SECONDS = 24 * 60 * 60;

export const DemoStartResponse = z.object({
  /** Where to go next: the demo school's overview. */
  redirect: z.string(),
  expiresAt: z.number().int(),
});

export const demoRoutes = {
  startDemo: { method: 'POST', path: '/api/auth/demo', response: DemoStartResponse },
} as const satisfies Record<string, RouteSpec>;
