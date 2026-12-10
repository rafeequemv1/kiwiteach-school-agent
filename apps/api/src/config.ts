import * as z from 'zod';
import type { Bindings } from './env';
import { ApiError } from './errors';

const LocalJwks = z
  .string()
  .transform((text, ctx) => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'must be JSON' });
      return z.NEVER;
    }
  })
  .pipe(z.object({ keys: z.array(z.looseObject({ kty: z.string() })).min(1) }));

const Settings = z
  .object({
    APP_ENV: z.enum(['development', 'test', 'production']),
    SUPABASE_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, '')),
    AUTH_JWKS_JSON: LocalJwks.optional(),
  })
  .superRefine((s, ctx) => {
    if (s.APP_ENV !== 'production') return;
    if (s.AUTH_JWKS_JSON) {
      ctx.addIssue({ code: 'custom', path: ['AUTH_JWKS_JSON'], message: 'is for tests only' });
    }
    if (!s.SUPABASE_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['SUPABASE_URL'], message: 'must use https' });
    }
  })
  .transform((s) => ({
    appEnv: s.APP_ENV,
    supabaseUrl: s.SUPABASE_URL,
    localJwks: s.AUTH_JWKS_JSON ?? null,
  }));

export type AppConfig = z.output<typeof Settings>;

export class ConfigError extends ApiError {
  constructor(readonly problems: string[]) {
    super(500, 'server_misconfigured', 'The service is not set up correctly. Please try later.', {
      cause: new Error(`Invalid settings: ${problems.join('; ')}`),
    });
    this.name = 'ConfigError';
  }
}

const cache = new WeakMap<object, AppConfig>();

/** Checks the Worker's settings once per env object. A bad setting fails every request. */
export function readConfig(env: Bindings): AppConfig {
  const cached = cache.get(env);
  if (cached) return cached;
  const parsed = Settings.safeParse(env);
  if (!parsed.success) {
    // Setting names and problems only, never values.
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`));
  }
  cache.set(env, parsed.data);
  return parsed.data;
}
