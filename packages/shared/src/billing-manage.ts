import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BILLING_INTERVALS, PLAN_KEY_PATTERN } from './plans';

/**
 * Changing or cancelling a school's Dodo subscription from Settings > Plan &
 * billing (decision 0017). The request goes to Dodo; the plan itself still
 * changes only when Dodo's signed webhook says so.
 */

export const SubscriptionChangeBody = z.discriminatedUnion('action', [
  /** Stop renewing: the plan lasts until the end of the period already paid. */
  z.strictObject({ action: z.literal('cancel') }),
  /** Undo a cancel before the period ends. */
  z.strictObject({ action: z.literal('resume') }),
  /** Switch to another plan bought online; Dodo prorates the difference now. */
  z.strictObject({
    action: z.literal('change'),
    plan: z.string().regex(PLAN_KEY_PATTERN),
    interval: z.enum(BILLING_INTERVALS),
  }),
]);

export const SubscriptionChangeResponse = z.object({
  ok: z.literal(true),
  /** True when the plan changes only once Dodo's webhook arrives (a plan change). */
  pending: z.boolean(),
});

export const billingManageRoutes = {
  changeSubscription: {
    method: 'POST',
    path: '/api/schools/:schoolId/billing/subscription',
    body: SubscriptionChangeBody,
    response: SubscriptionChangeResponse,
  },
} as const satisfies Record<string, RouteSpec>;
