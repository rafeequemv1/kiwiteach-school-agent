/**
 * The paid plans: one list for the public pricing page (apps/site) and the
 * app (Settings > Plan & billing, the API's entitlements). Plain data with no
 * imports, so the site can load it without the rest of the contract.
 *
 * A school with no plan row is on DEFAULT_PLAN. Changing a plan's limits here
 * changes them for every school on it the next time its plan is applied
 * (a payment event or an operator setting it); see decision 0017.
 */

/** The plans that ship in code (seeded into D1 by migration 0059). */
export const PLAN_KEYS = ['starter', 'pro', 'enterprise'] as const;
/**
 * A tier's key. Operators add tiers in Admin > Subscriptions (plan_tiers), so
 * any lowercase slug can name one; PLAN_KEYS are only the defaults.
 */
export type PlanKey = string;
export const PLAN_KEY_PATTERN = /^[a-z0-9_]{2,40}$/;

export const BILLING_INTERVALS = ['monthly', 'yearly'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const DEFAULT_PLAN: PlanKey = 'starter';

export interface PlanLimits {
  /** The school's monthly AI allowance (ai_budgets), in micro-dollars. */
  aiMonthlyMicros: number;
  /** Owners, admins and teachers. Soft: admins are warned when over. */
  staffSeats: number;
  /** Students on the school's roster. Soft, like staffSeats. */
  studentSeats: number;
}

/** What a plan includes. Shown on the plan card; not yet enforced by the features. */
export interface PlanFlags {
  onlineExams: boolean;
  studentProfiles: boolean;
  reports: boolean;
  prioritySupport: boolean;
}

export interface PlanFeature {
  name: string;
  icon: 'check';
  iconColor: string;
}

export interface Plan {
  key: PlanKey;
  title: string;
  description: string;
  currency: 'INR';
  /** free: no payment; fixed: bought online (checkout); custom: arranged with us. */
  pricing: 'free' | 'fixed' | 'custom';
  /** Prices in paise, as charged by the payment provider; null for custom plans. */
  monthlyPaise: number | null;
  yearlyPaise: number | null;
  highlight: boolean;
  badge: string | null;
  buttonText: string;
  features: PlanFeature[];
  limits: PlanLimits;
  flags: PlanFlags;
}

const feature = (name: string, iconColor: string): PlanFeature => ({
  name,
  icon: 'check',
  iconColor,
});

export const PLANS: readonly Plan[] = [
  {
    key: 'starter',
    title: 'Starter',
    description: 'For individual teachers getting started with AI test papers and a single class.',
    currency: 'INR',
    pricing: 'free',
    monthlyPaise: 0,
    yearlyPaise: 0,
    highlight: false,
    badge: null,
    buttonText: 'Start free',
    features: [
      feature('Core question bank access', 'text-green-500'),
      feature('Limited test generations per month', 'text-orange-500'),
      feature('Community support', 'text-teal-500'),
      feature('Single teacher workspace', 'text-blue-500'),
    ],
    limits: { aiMonthlyMicros: 5_000_000, staffSeats: 3, studentSeats: 60 },
    flags: { onlineExams: true, studentProfiles: true, reports: false, prioritySupport: false },
  },
  {
    key: 'pro',
    title: 'Pro',
    description: 'For institutes running online exams, student rosters, and scaled test series.',
    currency: 'INR',
    pricing: 'fixed',
    monthlyPaise: 199_900,
    yearlyPaise: 1_999_900,
    highlight: true,
    badge: 'Most popular',
    buttonText: 'Get Pro',
    features: [
      feature('Unlimited paper tests & scheduling', 'text-green-500'),
      feature('Online exams & proctoring basics', 'text-orange-500'),
      feature('Student profiles & classes', 'text-teal-500'),
      feature('OMR & performance reports', 'text-blue-500'),
      feature('Email support', 'text-zinc-500'),
    ],
    limits: { aiMonthlyMicros: 50_000_000, staffSeats: 25, studentSeats: 1_000 },
    flags: { onlineExams: true, studentProfiles: true, reports: true, prioritySupport: false },
  },
  {
    key: 'enterprise',
    title: 'Enterprise',
    description: 'Custom rollout, SSO, dedicated support, and compliance for large chains.',
    currency: 'INR',
    pricing: 'custom',
    monthlyPaise: null,
    yearlyPaise: null,
    highlight: false,
    badge: null,
    buttonText: 'Talk to sales',
    features: [
      feature('Everything in Pro', 'text-green-500'),
      feature('Custom integrations & SLAs', 'text-orange-500'),
      feature('Onboarding & training', 'text-teal-500'),
      feature('Dedicated success manager', 'text-blue-500'),
    ],
    limits: { aiMonthlyMicros: 200_000_000, staffSeats: 200, studentSeats: 10_000 },
    flags: { onlineExams: true, studentProfiles: true, reports: true, prioritySupport: true },
  },
];

export function planOf(key: PlanKey): Plan {
  const plan = PLANS.find((p) => p.key === key);
  if (!plan) throw new Error(`Unknown plan ${key}`);
  return plan;
}

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === 'string' && PLAN_KEY_PATTERN.test(value);
}

/** The tier `key` in `plans` (served by the API), else the code default, else the first. */
export function planIn(plans: readonly Plan[], key: PlanKey): Plan {
  return (
    plans.find((p) => p.key === key) ??
    PLANS.find((p) => p.key === key) ??
    plans[0] ??
    planOf(DEFAULT_PLAN)
  );
}

/** The price for an interval, in paise; null when the plan is not sold for it online. */
export function pricePaise(plan: Plan, interval: BillingInterval): number | null {
  if (plan.pricing !== 'fixed') return null;
  return interval === 'monthly' ? plan.monthlyPaise : plan.yearlyPaise;
}
