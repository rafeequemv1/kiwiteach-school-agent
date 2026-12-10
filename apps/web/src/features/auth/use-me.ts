import { routes } from '@kiwiteach/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '../../lib/api';

export const ME_KEY = ['me'] as const;

/** The signed-in user and their schools. A 401 error means signed out. */
export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: ({ signal }) => api(routes.me, { signal }) });
}

/**
 * Forget everything cached, then load the new user. Used after signing in or
 * out, so one person's data never shows to the next person on a shared device.
 */
export function useResetSession() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    queryClient.clear();
    await queryClient
      .fetchQuery({
        queryKey: ME_KEY,
        queryFn: ({ signal }) => api(routes.me, { signal }),
      })
      .catch(() => undefined);
  }, [queryClient]);
}
