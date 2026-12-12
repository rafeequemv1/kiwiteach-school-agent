import {
  type BillingInterval,
  type PlanKey,
  routes,
  type SubscriptionChangeBody,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Plan & billing: the school's plan and usage, and starting a Dodo checkout. */

export function useBilling(schoolId: string, waiting: boolean) {
  return useQuery({
    queryKey: ['billing', schoolId],
    queryFn: ({ signal }) => api(routes.schoolBilling, { params: { schoolId }, signal }),
    // After checkout, ask again until the payment webhook has changed the plan.
    refetchInterval: waiting ? 3000 : false,
  });
}

export function useCheckout(schoolId: string) {
  return useMutation({
    mutationFn: (v: { plan: PlanKey; interval: BillingInterval }) =>
      api(routes.startCheckout, { params: { schoolId }, body: v }),
    onSuccess: ({ url }) => window.location.assign(url),
  });
}

/** Rupees from paise, without decimals: 1,999. */
export const rupees = (paise: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(paise / 100);

/** A short date from Unix seconds. */
export const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString(undefined, { dateStyle: 'medium' });

/** Cancel at the period's end, undo that, or switch plan on the school's Dodo subscription. */
export function useSubscriptionChange(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: z.input<typeof SubscriptionChangeBody>) =>
      api(routes.changeSubscription, { params: { schoolId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['billing', schoolId] }),
  });
}
