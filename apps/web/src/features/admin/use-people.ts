import type { PlanTierBody } from '@kiwiteach/shared';
import { type Permission, routes } from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** People & access: accounts, custom roles, businesses, school details, subscription tiers. */

export type AccountFilter = 'all' | 'staff' | 'suspended';

export function useAccounts(q: string, filter: AccountFilter, offset: number) {
  return useQuery({
    queryKey: ['admin-accounts', q, filter, offset],
    queryFn: ({ signal }) =>
      api(routes.adminAccounts, { query: { q: q || undefined, filter, offset }, signal }),
    placeholderData: keepPreviousData,
  });
}

function useChange<V>(call: (v: V) => Promise<unknown>, keys: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const key of [...keys, 'platform-audit']) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}

export const useSetCustomRole = (userId: string) =>
  useChange(
    (roleId: string | null) =>
      api(routes.setAccountCustomRole, { params: { userId }, body: { roleId } }),
    ['admin-accounts', 'custom-roles', 'role-members'],
  );

/** Gives (roleId) or takes away (null) a custom role, for any account. */
export const useAssignCustomRole = () =>
  useChange(
    (v: { userId: string; roleId: string | null }) =>
      api(routes.setAccountCustomRole, {
        params: { userId: v.userId },
        body: { roleId: v.roleId },
      }),
    ['admin-accounts', 'custom-roles', 'role-members'],
  );

export const useSuspend = (userId: string) =>
  useChange(
    (v: { suspended: boolean; reason?: string }) =>
      api(routes.suspendAccount, { params: { userId }, body: v }),
    ['admin-accounts'],
  );

export function useCustomRoles() {
  return useQuery({
    queryKey: ['custom-roles'],
    queryFn: ({ signal }) => api(routes.customRoles, { signal }),
  });
}

export const useCreateRole = () =>
  useChange(
    (v: { name: string; description: string | null }) => api(routes.createCustomRole, { body: v }),
    ['custom-roles'],
  );

export const useUpdateRole = (roleId: string) =>
  useChange(
    (v: { name: string; description: string | null }) =>
      api(routes.updateCustomRole, { params: { roleId }, body: v }),
    ['custom-roles'],
  );

export const useDeleteRole = (roleId: string) =>
  useChange(
    () => api(routes.deleteCustomRole, { params: { roleId } }),
    ['custom-roles', 'admin-accounts'],
  );

export const useSetGrants = (roleId: string) =>
  useChange(
    (permissions: Permission[]) =>
      api(routes.setCustomRoleGrants, { params: { roleId }, body: { permissions } }),
    ['custom-roles'],
  );

export function useBusinesses() {
  return useQuery({
    queryKey: ['businesses'],
    queryFn: ({ signal }) => api(routes.businesses, { signal }),
  });
}

export const useCreateBusiness = () =>
  useChange((name: string) => api(routes.createBusiness, { body: { name } }), ['businesses']);

export const useRenameBusiness = (businessId: string) =>
  useChange(
    (name: string) => api(routes.renameBusiness, { params: { businessId }, body: { name } }),
    ['businesses'],
  );

export const useDeleteBusiness = (businessId: string) =>
  useChange(
    () => api(routes.deleteBusiness, { params: { businessId } }),
    ['businesses', 'school-detail'],
  );

export function useSchoolDetail(schoolId: string) {
  return useQuery({
    queryKey: ['school-detail', schoolId],
    queryFn: ({ signal }) => api(routes.adminSchoolDetail, { params: { schoolId }, signal }),
  });
}

export const useSetSchoolBusiness = (schoolId: string) =>
  useChange(
    (businessId: string | null) =>
      api(routes.setSchoolBusiness, { params: { schoolId }, body: { businessId } }),
    ['businesses', 'school-detail'],
  );

export function usePlanTiers() {
  return useQuery({
    queryKey: ['plan-tiers'],
    queryFn: ({ signal }) => api(routes.adminPlanTiers, { signal }),
  });
}

type TierBody = z.input<typeof PlanTierBody>;

export const useCreateTier = () =>
  useChange(
    (v: TierBody & { key: string }) => api(routes.createPlanTier, { body: v }),
    ['plan-tiers', 'plan-banks'],
  );

export const useUpdateTier = (key: string) =>
  useChange(
    (v: TierBody) => api(routes.updatePlanTier, { params: { key }, body: v }),
    ['plan-tiers', 'plan-banks'],
  );

export const useDeleteTier = (key: string) =>
  useChange(() => api(routes.deletePlanTier, { params: { key } }), ['plan-tiers', 'plan-banks']);

/** Admin > Roles & permissions > Manage members: who holds a built-in or custom role. */
export function useRoleMembers(role: string, q: string, offset: number) {
  return useQuery({
    queryKey: ['role-members', role, q, offset],
    queryFn: ({ signal }) =>
      api(routes.roleMembers, { query: { role, q: q || undefined, offset }, signal }),
    placeholderData: keepPreviousData,
  });
}
