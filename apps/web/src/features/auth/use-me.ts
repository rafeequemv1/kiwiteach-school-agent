import { routes, SIGN_IN_PATH } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const ME_KEY = ['me'] as const;

/** The signed-in user and their schools. A 401 error means signed out. */
export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: ({ signal }) => api(routes.me, { signal }) });
}

/**
 * Sign out, then load the sign-in page fresh. A full page load drops every
 * cached answer at once, so one person's data never shows to the next person
 * on a shared device, and no open screen refetches on the way out.
 */
export async function signOutAndLeave(): Promise<void> {
  await api(routes.signOut).catch(() => undefined);
  window.location.replace(SIGN_IN_PATH);
}
