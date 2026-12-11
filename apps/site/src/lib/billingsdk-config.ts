export interface Plan {
  id: string;
  title: string;
  description: string;
  highlight?: boolean;
  type?: 'monthly' | 'yearly';
  currency?: string;
  monthlyPrice: string;
  yearlyPrice: string;
  buttonText: string;
  badge?: string;
  features: {
    name: string;
    icon: string;
    iconColor?: string;
  }[];
}

export interface CurrentPlan {
  plan: Plan;
  type: 'monthly' | 'yearly' | 'custom';
  price?: string;
  nextBillingDate: string;
  paymentMethod: string;
  status: 'active' | 'inactive' | 'past_due' | 'cancelled';
}

/**
 * The plans shown when the page skips loading (the landing page's pricing
 * tab): the same plans as everywhere else, from packages/shared/src/plans.ts.
 */
export { marketingPricingPlans as fallbackPricingPlans } from '@/lib/marketingPricing';
