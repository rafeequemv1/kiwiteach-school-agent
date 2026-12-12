import { type PlatformRole, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The operator pages: schools with their AI limits and banks, and staff roles. */

export function useAdminSchools(q: string) {
  return useQuery({
    queryKey: ['admin-schools', q],
    queryFn: ({ signal }) => api(routes.adminSchools, { query: { q: q || undefined }, signal }),
    placeholderData: (previous) => previous,
  });
}

export function useCollections() {
  return useQuery({
    queryKey: ['admin-collections'],
    queryFn: ({ signal }) => api(routes.adminCollections, { signal }),
    staleTime: 10 * 60_000,
  });
}

function useSchoolChange<V>(call: (v: V) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => void client.invalidateQueries({ queryKey: ['admin-schools'] }),
  });
}

export const useSetBudget = (schoolId: string) =>
  useSchoolChange((limitMicros: number) =>
    api(routes.setSchoolBudget, { params: { schoolId }, body: { limitMicros } }),
  );

export const useSetGrants = (schoolId: string) =>
  useSchoolChange((kbIds: string[]) =>
    api(routes.setSchoolGrants, { params: { schoolId }, body: { kbIds } }),
  );

export function useAdminUsers(q: string) {
  return useQuery({
    queryKey: ['admin-users', q],
    queryFn: ({ signal }) => api(routes.adminUsers, { query: { q }, signal }),
    enabled: q.length >= 2,
    placeholderData: (previous) => previous,
  });
}

export function useSetRoles(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (roles: PlatformRole[]) =>
      api(routes.setUserRoles, { params: { userId }, body: { roles } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-users'] });
      void client.invalidateQueries({ queryKey: ['platform-audit'] });
    },
  });
}
