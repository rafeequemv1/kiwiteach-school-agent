import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { ME_KEY } from '../auth/use-me';

/** Settings, Business: the businesses the user owns, with their schools. */
export function useMyBusinesses() {
  return useQuery({
    queryKey: ['my-businesses'],
    queryFn: ({ signal }) => api(routes.myBusinesses, { signal }),
    staleTime: 60_000,
  });
}

export function useBusinessPeople(businessId: string) {
  return useQuery({
    queryKey: ['business-people', businessId],
    queryFn: ({ signal }) => api(routes.myBusinessPeople, { params: { businessId }, signal }),
  });
}

export function useJoinBusinessSchool(businessId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (schoolId: string) =>
      api(routes.joinBusinessSchool, { params: { businessId, schoolId } }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['my-businesses'] });
      void client.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

export function useBusinessInvite(businessId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; role: 'admin' | 'teacher'; schoolIds: string[] }) =>
      api(routes.businessInvite, { params: { businessId }, body }),
    onSettled: () => void client.invalidateQueries({ queryKey: ['my-businesses'] }),
  });
}
