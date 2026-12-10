import type { Db } from '@kiwiteach/db';
import type { AppConfig } from './config';

/** Bindings from wrangler.jsonc (typed in worker-configuration.d.ts), plus test-only ones. */
export type Bindings = Env & {
  /** A local JWKS for tests and local development. Refused when APP_ENV is production. */
  AUTH_JWKS_JSON?: string;
};

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string | null;
}

export interface AppEnv {
  Bindings: Bindings;
  Variables: {
    requestId: string;
    config: AppConfig;
    /** Set by requireAuth. Only read it on routes behind it. */
    user: AuthUser;
    /** This request's database handle, opened on first use. */
    db: () => Db;
  };
}
