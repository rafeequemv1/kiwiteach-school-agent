import { ApiCallError, type CallOptions, callApi, type RouteSpec } from '@kiwiteach/shared';
import type * as z from 'zod';

type ApiOptions<R extends RouteSpec> = Omit<CallOptions<R>, 'baseUrl' | 'fetch'>;

/** Calls an API route on this site. The session cookie goes along automatically. */
export function api<R extends RouteSpec>(
  route: R,
  options = {} as ApiOptions<R>,
): Promise<z.output<R['response']>> {
  return callApi(route, options as CallOptions<R>);
}

/** True when the API says nobody is signed in (or the session has ended). */
export function isSignedOut(err: unknown): boolean {
  return err instanceof ApiCallError && err.status === 401;
}

/** Retry network failures and server errors, never client errors such as 403. */
export function shouldRetry(failureCount: number, err: unknown): boolean {
  if (failureCount >= 2) return false;
  if (err instanceof ApiCallError) return err.status >= 500 || err.status === 429;
  return true;
}
