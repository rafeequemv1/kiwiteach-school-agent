import type { AppConfig } from './config';

/**
 * Bindings from wrangler.jsonc (typed in worker-configuration.d.ts) plus
 * secrets set with `wrangler secret put` and test-only settings.
 */
export type Bindings = Env & {
  AUTH_SECRET: string;
  /** Google sign-in is offered only when both are set. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Google's signing keys for tests. Refused when APP_ENV is production. */
  GOOGLE_JWKS_JSON?: string;
};

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  accountType: 'student' | 'teacher' | null;
}

export interface AppEnv {
  Bindings: Bindings;
  Variables: {
    requestId: string;
    config: AppConfig;
    /** Set by requireSession. Only read it on routes behind it. */
    user: AuthUser;
  };
}
