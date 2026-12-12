import { PLANS, type Plan as PlanData } from '@kiwiteach/shared/plans';
import type { Plan } from '@/lib/billingsdk-config';

const INR = '₹';

function paiseToRupeeAmountString(paise: number): string {
  return String(Math.round(paise / 100));
}

function toPlan(plan: PlanData): Plan {
  const base = {
    id: plan.key,
    title: plan.title,
    description: plan.description,
    currency: INR,
    highlight: plan.highlight,
    badge: plan.badge ?? undefined,
    buttonText: plan.buttonText,
    features: plan.features.map((f) => ({ ...f })),
  };
  if (plan.pricing === 'custom') {
    return { ...base, monthlyPrice: 'Custom', yearlyPrice: 'Custom' };
  }
  return {
    ...base,
    monthlyPrice: paiseToRupeeAmountString(plan.monthlyPaise ?? 0),
    yearlyPrice: paiseToRupeeAmountString(plan.yearlyPaise ?? 0),
  };
}

/** The built-in plans (packages/shared/src/plans.ts), in the pricing table's shape: the fallback. */
export const marketingPricingPlans: Plan[] = PLANS.map(toPlan);

/** The live tiers (Admin > Subscriptions, plan_tiers in D1), served by the Worker. */
const PLANS_PATH = '/api/public/plans';
const FETCH_TIMEOUT_MS = 5000;

function looksLikePlan(value: unknown): value is PlanData {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<PlanData>;
  return (
    typeof p.key === 'string' &&
    typeof p.title === 'string' &&
    typeof p.description === 'string' &&
    typeof p.buttonText === 'string' &&
    (p.pricing === 'free' || p.pricing === 'fixed' || p.pricing === 'custom') &&
    Array.isArray(p.features)
  );
}

let request: Promise<Plan[] | null> | null = null;

async function loadLivePlans(): Promise<Plan[] | null> {
  try {
    const res = await fetch(PLANS_PATH, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { plans?: unknown };
    const plans = Array.isArray(body.plans) ? body.plans.filter(looksLikePlan) : [];
    return plans.length ? plans.map(toPlan) : null;
  } catch {
    return null;
  }
}

/**
 * The plans for the pricing page: the live tiers the app sells, so the page
 * shows what checkout charges; the built-in list if the API cannot be reached.
 */
export async function fetchMarketingPricingPlans(): Promise<Plan[] | null> {
  request ??= loadLivePlans().then((live) => {
    if (!live) request = null; // try again next time
    return live;
  });
  const live = await request;
  return live ?? (marketingPricingPlans.length ? marketingPricingPlans : null);
}
