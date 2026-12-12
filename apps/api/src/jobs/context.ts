import type { Context } from 'hono';
import { readConfig } from '../config';
import type { AppEnv, AuthUser, Bindings } from '../env';

/**
 * A stand-in for a request's context, for code shared with the routes (the
 * AI helpers read the env, the settings, the user id and a request id from
 * it) when it runs in a background job, outside any request. It carries the
 * id of the operator who started the job and nothing else about them.
 */
export function jobContext(
  env: Bindings,
  userId: string,
  requestId: string,
  waitUntil: (p: Promise<unknown>) => void,
): Context<AppEnv> {
  const user: AuthUser = {
    id: userId,
    email: '',
    displayName: null,
    accountType: null,
    demoExpiresAt: null,
  };
  const vars = { user, config: readConfig(env), requestId };
  const stand = {
    env,
    var: vars,
    get: (key: keyof typeof vars) => vars[key],
    header: () => undefined,
    executionCtx: { waitUntil, passThroughOnException: () => undefined, props: {} },
  };
  return stand as unknown as Context<AppEnv>;
}
