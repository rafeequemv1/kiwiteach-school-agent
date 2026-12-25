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
  /** Secret. When set, email goes through Resend instead of the EMAIL binding. */
  RESEND_API_KEY?: string;
  /** Secret. Claude's API key (decision 0034); without it no Claude model is offered. */
  ANTHROPIC_API_KEY?: string;
  /** Google's signing keys for tests. Refused when APP_ENV is production. */
  GOOGLE_JWKS_JSON?: string;
  /** Workers AI model for the chat; see ai/model.ts for the default. */
  AI_CHAT_MODEL?: string;
  /** Workers AI model for the School Agent's tool loop; see ai/model.ts for the default. */
  AI_AGENT_MODEL?: string;
  /**
   * Dodo Payments (decision 0017): the API key and webhook secret are secrets;
   * DODO_API_BASE and the product ids (DODO_PRODUCT_<PLAN>_<INTERVAL>) are
   * vars. Online payment is offered only when all of them are set.
   */
  DODO_API_KEY?: string;
  DODO_WEBHOOK_SECRET?: string;
  DODO_API_BASE?: string;
  /** '1' uses a fake chat model (tests and the smoke test). Ignored in production. */
  AI_FAKE?: string;
};

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  accountType: 'student' | 'teacher' | null;
  /** Set for a demo account (decision 0018): when it ends. */
  demoExpiresAt: number | null;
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
