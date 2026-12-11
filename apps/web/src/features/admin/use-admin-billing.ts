import { type PlanKey, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The operators' billing tab: subscriptions, payments, plans set by hand, plan banks. */

export function useAdminBilling() {
  return useQuery({
    queryKey: ['admin-billing'],
    queryFn: ({ signal }) => api(routes.adminBilling, { query: {}, signal }),
  });
}

export function usePlanBanks() {
  return useQuery({
    queryKey: ['plan-banks'],
    queryFn: ({ signal }) => api(routes.planBanks, { signal }),
  });
}

function useChange<V>(call: (v: V) => Promise<unknown>, keys: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const key of keys) void client.invalidateQueries({ queryKey: [key] });
    },
  });
}

export const useSetPlan = (schoolId: string) =>
  useChange(
    (v: { plan: PlanKey; note: string }) =>
      api(routes.setSchoolPlan, { params: { schoolId }, body: v }),
    ['admin-schools', 'admin-billing'],
  );

export const useRefundNote = (paymentId: string) =>
  useChange(
    (note: string) => api(routes.refundNote, { params: { paymentId }, body: { note } }),
    ['admin-billing'],
  );

export const useSetPlanBanks = (plan: PlanKey) =>
  useChange(
    (kbIds: string[]) => api(routes.setPlanBanks, { params: { plan }, body: { kbIds } }),
    ['plan-banks'],
  );
