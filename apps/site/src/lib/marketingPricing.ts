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

/** The plans the app sells (packages/shared/src/plans.ts), in the pricing table's shape. */
export const marketingPricingPlans: Plan[] = PLANS.map(toPlan);

/**
 * The plans for the pricing page. One source with the app's Settings > Plan
 * & billing, so the page always shows what checkout charges. Async as before.
 */
export async function fetchMarketingPricingPlans(): Promise<Plan[] | null> {
  return marketingPricingPlans.length ? marketingPricingPlans : null;
}
