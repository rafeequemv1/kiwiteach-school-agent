import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BILLING_INTERVALS, PLAN_KEY_PATTERN } from './plans';

/**
 * Paid plans through Dodo Payments (decision 0017): a school's plan and usage,
 * checkout for owners and admins, the payment provider's webhook, and the
 * operator's billing pages.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.uuid();

export const PlanKeySchema = z.string().regex(PLAN_KEY_PATTERN);
export const BillingIntervalSchema = z.enum(BILLING_INTERVALS);
/** active: paid up (or free); on_hold: a renewal payment failed and is being retried. */
export const PlanStatusSchema = z.enum(['active', 'on_hold']);
export const SubscriptionStatusSchema = z.enum([
  'pending',
  'active',
  'on_hold',
  'cancelled',
  'failed',
  'expired',
]);

export const PlanFlagsSchema = z.object({
  onlineExams: z.boolean(),
  studentProfiles: z.boolean(),
  reports: z.boolean(),
  prioritySupport: z.boolean(),
});

/** One tier as Plan & billing shows it (the `Plan` interface in plans.ts). */
export const PlanSchema = z.object({
  key: PlanKeySchema,
  title: z.string(),
  description: z.string(),
  currency: z.literal('INR'),
  pricing: z.enum(['free', 'fixed', 'custom']),
  monthlyPaise: z.number().nullable(),
  yearlyPaise: z.number().nullable(),
  highlight: z.boolean(),
  badge: z.string().nullable(),
  buttonText: z.string(),
  features: z.array(
    z.object({ name: z.string(), icon: z.literal('check'), iconColor: z.string() }),
  ),
  limits: z.object({
    aiMonthlyMicros: z.number(),
    staffSeats: z.number(),
    studentSeats: z.number(),
  }),
  flags: PlanFlagsSchema,
});

export const SchoolPlan = z.object({
  key: PlanKeySchema,
  status: PlanStatusSchema,
  /** dodo: bought online; operator: set by KiwiTeach; default: never changed (free). */
  source: z.enum(['dodo', 'operator', 'default']),
  interval: BillingIntervalSchema.nullable(),
  /** Unix seconds: the next renewal of a bought plan. */
  renewsAt: z.number().nullable(),
  cancelAtPeriodEnd: z.boolean(),
});

export const BillingUsage = z.object({
  staff: z.number(),
  students: z.number(),
  aiSpentMicros: z.number(),
  aiLimitMicros: z.number(),
});

export const PaymentRow = z.object({
  id: z.string(),
  status: z.string(),
  amountMinor: z.number(),
  currency: z.string(),
  createdAt: z.number(),
  refundNote: z.string().nullable(),
});

export const BillingResponse = z.object({
  /** False when online payment is not set up: plans show, Upgrade does not. */
  checkoutEnabled: z.boolean(),
  plan: SchoolPlan,
  /** The tiers on offer (active ones, plus the school's own even if retired). */
  plans: z.array(PlanSchema),
  usage: BillingUsage,
  /** Plans and intervals this school can buy online now. */
  purchasable: z.array(z.object({ plan: PlanKeySchema, interval: BillingIntervalSchema })),
  /** A checkout started in the last day whose payment has not been confirmed yet. */
  pending: z.object({ plan: PlanKeySchema, createdAt: z.number() }).nullable(),
  payments: z.array(PaymentRow),
});

export const CheckoutBody = z.strictObject({
  plan: PlanKeySchema,
  interval: BillingIntervalSchema,
});
export const CheckoutResponse = z.object({ url: z.url({ protocol: /^https$/ }) });

export const WebhookResponse = z.object({ received: z.literal(true) });

// Operators

export const AdminBillingQuery = z.object({
  schoolId: Id.optional(),
});
export const AdminSubscription = z.object({
  id: z.string(),
  schoolId: z.string(),
  schoolName: z.string(),
  plan: PlanKeySchema,
  interval: BillingIntervalSchema,
  status: SubscriptionStatusSchema,
  renewsAt: z.number().nullable(),
  updatedAt: z.number(),
});
export const AdminPayment = PaymentRow.extend({
  schoolId: z.string(),
  schoolName: z.string(),
  subscriptionId: z.string().nullable(),
});
export const AdminBillingResponse = z.object({
  subscriptions: z.array(AdminSubscription),
  payments: z.array(AdminPayment),
});

export const SetPlanBody = z.strictObject({
  plan: PlanKeySchema,
  /** Why: kept in the school's audit log. */
  note: z.string().trim().min(3).max(300),
});
export const PaymentParams = z.object({ paymentId: z.string().min(1).max(64) });
export const RefundNoteBody = z.strictObject({ note: z.string().trim().min(3).max(500) });

export const PlanParams = z.object({ plan: PlanKeySchema });
export const PlanBanksResponse = z.object({
  plans: z.array(z.object({ plan: PlanKeySchema, kbIds: z.array(z.string()) })),
});
export const PlanBanksBody = z.strictObject({
  kbIds: z.array(z.string().min(1).max(64)).max(50),
});

export const billingRoutes = {
  schoolBilling: {
    method: 'GET',
    path: '/api/schools/:schoolId/billing',
    response: BillingResponse,
  },
  startCheckout: {
    method: 'POST',
    path: '/api/schools/:schoolId/billing/checkout',
    body: CheckoutBody,
    response: CheckoutResponse,
  },
  /** Called by Dodo Payments, signed (Standard Webhooks); never by the app. */
  dodoWebhook: {
    method: 'POST',
    path: '/api/public/billing/dodo-webhook',
    response: WebhookResponse,
  },
  adminBilling: {
    method: 'GET',
    path: '/api/admin/billing',
    query: AdminBillingQuery,
    response: AdminBillingResponse,
  },
  setSchoolPlan: {
    method: 'PATCH',
    path: '/api/admin/schools/:schoolId/plan',
    body: SetPlanBody,
    response: Ok,
  },
  refundNote: {
    method: 'POST',
    path: '/api/admin/billing/payments/:paymentId/refund-note',
    body: RefundNoteBody,
    response: Ok,
  },
  planBanks: {
    method: 'GET',
    path: '/api/admin/plan-banks',
    response: PlanBanksResponse,
  },
  setPlanBanks: {
    method: 'PATCH',
    path: '/api/admin/plan-banks/:plan',
    body: PlanBanksBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
