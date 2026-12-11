import * as z from 'zod';
import type { Bindings } from './env';
import { ApiError } from './errors';

const Jwks = z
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

/** $200 a month across every school, unless AI_PLATFORM_MONTHLY_LIMIT_MICROS says otherwise. */
export const DEFAULT_AI_PLATFORM_MONTHLY_LIMIT_MICROS = 200_000_000;

const Settings = z
  .object({
    APP_ENV: z.enum(['development', 'test', 'production']),
    /** Where the app is served, e.g. https://kiwiteach.com. Used for redirects and origin checks. */
    APP_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, '')),
    /** Keys sign-in code hashes and sign-in cookies. A secret, at least 32 characters. */
    AUTH_SECRET: z.string().min(32),
    EMAIL_FROM: z.email(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_JWKS_JSON: Jwks.optional(),
    /** AI spend across all schools in a month, in micro-dollars; on top of each school's own limit. */
    AI_PLATFORM_MONTHLY_LIMIT_MICROS: z
      .string()
      .regex(/^\d{1,15}$/, 'must be a whole number of micro-dollars')
      .transform(Number)
      .optional(),
  })
  .superRefine((s, ctx) => {
    if (Boolean(s.GOOGLE_CLIENT_ID) !== Boolean(s.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_SECRET'],
        message: 'set both Google settings or neither',
      });
    }
    if (s.APP_ENV !== 'production') return;
    if (s.GOOGLE_JWKS_JSON) {
      ctx.addIssue({ code: 'custom', path: ['GOOGLE_JWKS_JSON'], message: 'is for tests only' });
    }
    if (!s.APP_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['APP_URL'], message: 'must use https' });
    }
  })
  .transform((s) => ({
    appEnv: s.APP_ENV,
    appUrl: s.APP_URL,
    appOrigin: new URL(s.APP_URL).origin,
    authSecret: s.AUTH_SECRET,
    emailFrom: s.EMAIL_FROM,
    google:
      s.GOOGLE_CLIENT_ID && s.GOOGLE_CLIENT_SECRET
        ? { clientId: s.GOOGLE_CLIENT_ID, clientSecret: s.GOOGLE_CLIENT_SECRET }
        : null,
    googleJwks: s.GOOGLE_JWKS_JSON ?? null,
    aiPlatformMonthlyLimitMicros:
      s.AI_PLATFORM_MONTHLY_LIMIT_MICROS ?? DEFAULT_AI_PLATFORM_MONTHLY_LIMIT_MICROS,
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
