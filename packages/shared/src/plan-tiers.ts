import * as z from 'zod';
import { PlanFlagsSchema, PlanKeySchema, PlanSchema } from './billing';
import type { RouteSpec } from './contract';

/**
 * Subscription tiers kept in D1 (Admin > Subscriptions, migration 0059): the
 * shape the app shows on Plan & billing, and the operators' editor.
 */

const Ok = z.object({ ok: z.literal(true) });

const ProductId = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,64}$/)
  .nullable();
const Paise = z.number().int().min(0).max(100_000_000).nullable();

/** An operator's view of a tier: the plan plus its admin-only fields. */
export const AdminPlanTier = PlanSchema.extend({
  active: z.boolean(),
  sortOrder: z.number(),
  productMonthly: z.string().nullable(),
  productYearly: z.string().nullable(),
  kbIds: z.array(z.string()),
  /** Schools on this tier now; a tier in use can be retired, not deleted. */
  schools: z.number(),
});
export const AdminPlanTiersResponse = z.object({ tiers: z.array(AdminPlanTier) });

export const PlanTierBody = z.strictObject({
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300),
  pricing: z.enum(['free', 'fixed', 'custom']),
  monthlyPaise: Paise,
  yearlyPaise: Paise,
  highlight: z.boolean(),
  badge: z.string().trim().min(1).max(30).nullable(),
  buttonText: z.string().trim().min(1).max(40),
  features: z.array(z.string().trim().min(1).max(120)).max(12),
  aiMonthlyMicros: z.number().int().min(0).max(1_000_000_000),
  staffSeats: z.number().int().min(0).max(1_000_000),
  studentSeats: z.number().int().min(0).max(10_000_000),
  flags: PlanFlagsSchema,
  productMonthly: ProductId,
  productYearly: ProductId,
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
});
export const CreatePlanTierBody = PlanTierBody.extend({ key: PlanKeySchema });
export const PlanTierParams = z.object({ key: PlanKeySchema });

/** The active tiers for the public pricing page, in display order. */
export const PublicPlansResponse = z.object({ plans: z.array(PlanSchema) });

export const planTierRoutes = {
  publicPlans: {
    method: 'GET',
    path: '/api/public/plans',
    response: PublicPlansResponse,
  },
  adminPlanTiers: {
    method: 'GET',
    path: '/api/admin/plan-tiers',
    response: AdminPlanTiersResponse,
  },
  createPlanTier: {
    method: 'POST',
    path: '/api/admin/plan-tiers',
    body: CreatePlanTierBody,
    response: Ok,
  },
  updatePlanTier: {
    method: 'PATCH',
    path: '/api/admin/plan-tiers/:key',
    body: PlanTierBody,
    response: Ok,
  },
  deletePlanTier: {
    method: 'DELETE',
    path: '/api/admin/plan-tiers/:key',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
