import { BILLING_INTERVALS, type BillingInterval, PLANS, type PlanKey } from '@kiwiteach/shared';
import type { Bindings } from '../env';
import { log } from '../log';

/**
 * Dodo Payments settings (decision 0017). Online payment is on only when the
 * API key and webhook secret (secrets) and the API base (var) are all set and
 * well formed. Product ids come from DODO_PRODUCT_* vars or from each tier. Anything less turns payment off and
 * keeps the rest of the app running: plans still show, Upgrade does not.
 */

export interface Product {
  plan: PlanKey;
  interval: BillingInterval;
  productId: string;
}

export interface BillingConfig {
  apiBase: string;
  apiKey: string;
  /** The webhook signing key: the bytes after `whsec_`, base64-decoded. */
  webhookKey: Uint8Array;
  products: Product[];
}

/** The var holding a plan's product id, e.g. DODO_PRODUCT_PRO_MONTHLY. */
export const productVar = (plan: PlanKey, interval: BillingInterval) =>
  `DODO_PRODUCT_${plan.toUpperCase()}_${interval.toUpperCase()}`;

const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;

function text(env: Bindings, name: string): string | undefined {
  const value = (env as unknown as Record<string, unknown>)[name];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function webhookKey(secret: string | undefined): Uint8Array | undefined {
  if (!secret?.startsWith('whsec_')) return undefined;
  try {
    const bytes = Uint8Array.from(atob(secret.slice('whsec_'.length)), (ch) => ch.charCodeAt(0));
    return bytes.length >= 16 ? bytes : undefined;
  } catch {
    return undefined;
  }
}

function apiBase(value: string | undefined, production: boolean): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && (production || url.protocol !== 'http:')) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export function readBilling(env: Bindings, production: boolean): BillingConfig | null {
  const products: Product[] = [];
  for (const plan of PLANS) {
    if (plan.pricing !== 'fixed') continue;
    for (const interval of BILLING_INTERVALS) {
      const productId = text(env, productVar(plan.key, interval));
      if (productId && PRODUCT_ID.test(productId)) {
        products.push({ plan: plan.key, interval, productId });
      }
    }
  }
  const config = {
    apiBase: apiBase(text(env, 'DODO_API_BASE'), production),
    apiKey: text(env, 'DODO_API_KEY'),
    webhookKey: webhookKey(text(env, 'DODO_WEBHOOK_SECRET')),
  };
  const missing = Object.entries(config)
    .filter(([, value]) => value === undefined)
    .map(([name]) => name);
  // Product ids may also be set per tier in Admin > Subscriptions (billing/tiers.ts).
  if (missing.length) {
    // Names only, never values. Silent until a secret or product is set (local dev, CI).
    const started = config.apiKey || config.webhookKey || products.length;
    if (started) log('warn', 'billing_off', { missing });
    return null;
  }
  return { ...(config as Omit<BillingConfig, 'products'>), products };
}
