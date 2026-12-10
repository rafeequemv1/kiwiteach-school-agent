import { ApiCallError, type CallOptions, callApi, type RouteSpec } from '@kiwiteach/shared';
import type * as z from 'zod';
import { auth as authClient } from './auth';

type ApiOptions<R extends RouteSpec> = Omit<CallOptions<R>, 'token' | 'baseUrl' | 'fetch'>;

/** Calls an API route as the signed-in user, refreshing the session once if it has expired. */
export async function api<R extends RouteSpec>(
  route: R,
  options = {} as ApiOptions<R>,
): Promise<z.output<R['response']>> {
  const auth = authClient();
  const call = (token: string | undefined) =>
    callApi(route, { ...options, token } as CallOptions<R>);

  const { data } = await auth.getSession();
  try {
    return await call(data.session?.access_token);
  } catch (err) {
    if (!(err instanceof ApiCallError) || err.code !== 'token_expired') throw err;
    const refreshed = await auth.refreshSession();
    if (!refreshed.data.session) throw err;
    return call(refreshed.data.session.access_token);
  }
}

/** Retry network failures and server errors, never client errors such as 403. */
export function shouldRetry(failureCount: number, err: unknown): boolean {
  if (failureCount >= 2) return false;
  if (err instanceof ApiCallError) return err.status >= 500 || err.status === 429;
  return true;
}
