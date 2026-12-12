import type { PlanTiersTable, TenantDb } from '@kiwiteach/db';
import {
  BILLING_INTERVALS,
  type BillingInterval,
  PLANS,
  type Plan,
  type PlanFlags,
  type PlanKey,
} from '@kiwiteach/shared';
import type { Selectable } from 'kysely';
import { cached, forget } from '../platform/cache';
import type { BillingConfig, Product } from './settings';

/**
 * Subscription tiers (plan_tiers, Admin > Subscriptions): what each plan
 * costs, includes and allows, and its Dodo product ids. Read on every
 * Plan & billing view and payment event, so kept briefly per isolate.
 */

export type TierRow = Selectable<PlanTiersTable>;

const KEY = 'plan-tiers';
const TTL_MS = 30_000;
const COLORS = ['text-green-500', 'text-orange-500', 'text-teal-500', 'text-blue-500'];
const NO_FLAGS: PlanFlags = {
  onlineExams: false,
  studentProfiles: false,
  reports: false,
  prioritySupport: false,
};

/** Every tier, retired ones included, in display order. */
export function loadTiers(db: TenantDb): Promise<TierRow[]> {
  return cached(KEY, TTL_MS, () =>
    db.query.selectFrom('plan_tiers').selectAll().orderBy('sort_order').orderBy('key').execute(),
  );
}

export const forgetTiers = () => forget(KEY);

function json<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function tierFeatures(row: TierRow): string[] {
  const list = json<unknown>(row.features, []);
  return Array.isArray(list) ? list.filter((f): f is string => typeof f === 'string') : [];
}

export function tierFlags(row: TierRow): PlanFlags {
  return { ...NO_FLAGS, ...json<Partial<PlanFlags>>(row.flags, {}) };
}

export function tierPlan(row: TierRow): Plan {
  return {
    key: row.key,
    title: row.title,
    description: row.description,
    currency: 'INR',
    pricing: row.pricing,
    monthlyPaise: row.pricing === 'custom' ? null : row.monthly_paise,
    yearlyPaise: row.pricing === 'custom' ? null : row.yearly_paise,
    highlight: row.highlight === 1,
    badge: row.badge,
    buttonText: row.button_text,
    features: tierFeatures(row).map((name, i) => ({
      name,
      icon: 'check',
      iconColor: COLORS[i % COLORS.length] ?? 'text-green-500',
    })),
    limits: {
      aiMonthlyMicros: row.ai_monthly_micros,
      staffSeats: row.staff_seats,
      studentSeats: row.student_seats,
    },
    flags: tierFlags(row),
  };
}

/** A tier as a Plan, falling back to the code defaults for a key with no row. */
export async function planFor(db: TenantDb, key: PlanKey): Promise<Plan> {
  const row = (await loadTiers(db)).find((t) => t.key === key);
  if (row) return tierPlan(row);
  return PLANS.find((p) => p.key === key) ?? (PLANS[0] as Plan);
}

/** The tiers a school sees: active ones, plus its own even when retired. */
export async function offeredPlans(db: TenantDb, current: PlanKey): Promise<Plan[]> {
  const rows = (await loadTiers(db)).filter((t) => t.active === 1 || t.key === current);
  return rows.length ? rows.map(tierPlan) : [...PLANS];
}

/**
 * Dodo products: a tier's own product id, else the DODO_PRODUCT_<KEY>_<INTERVAL>
 * var. `forSale` keeps only active, fixed-price tiers; without it every known
 * product counts, so a retired tier's subscriptions still renew.
 */
export async function productsFor(
  db: TenantDb,
  billing: BillingConfig,
  forSale: boolean,
): Promise<Product[]> {
  const tiers = await loadTiers(db);
  const products: Product[] = [];
  const own = (row: TierRow, interval: BillingInterval) =>
    interval === 'monthly' ? row.product_monthly : row.product_yearly;
  for (const row of tiers) {
    if (forSale && (row.active !== 1 || row.pricing !== 'fixed')) continue;
    for (const interval of BILLING_INTERVALS) {
      const fromVar = billing.products.find((p) => p.plan === row.key && p.interval === interval);
      const productId = own(row, interval) ?? fromVar?.productId;
      if (productId) products.push({ plan: row.key, interval, productId });
    }
  }
  if (!forSale) {
    for (const p of billing.products) {
      if (!tiers.some((t) => t.key === p.plan)) products.push(p);
    }
  }
  return products;
}
