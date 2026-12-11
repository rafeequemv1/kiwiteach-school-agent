import { type BillingInterval, type PlanKey, routes } from '@kiwiteach/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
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
