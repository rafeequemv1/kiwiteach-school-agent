import { env } from 'cloudflare:workers';
import { signWebhook } from '../src/billing/signature';
import type { Bindings } from '../src/env';
import { callWith } from './support';

/** Dodo settings for tests: a fresh webhook key per run, products, a fake API. */
export const KEY = crypto.getRandomValues(new Uint8Array(32));
export const DODO_BASE = 'https://dodo.test';
export const PRO_MONTHLY = 'pdt_pro_monthly';
export const PRO_YEARLY = 'pdt_pro_yearly';
export const BILLING = {
  DODO_API_KEY: 'test-dodo-key',
  DODO_WEBHOOK_SECRET: `whsec_${btoa(String.fromCharCode(...KEY))}`,
  DODO_API_BASE: DODO_BASE,
  DODO_PRODUCT_PRO_MONTHLY: PRO_MONTHLY,
  DODO_PRODUCT_PRO_YEARLY: PRO_YEARLY,
} as Partial<Bindings>;
export const WEBHOOK = '/api/public/billing/dodo-webhook';

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export interface Delivery {
  id?: string;
  timestamp?: number;
  key?: Uint8Array;
  signature?: string;
  overrides?: Partial<Bindings>;
}

/** Sends `event` as Dodo would: signed, with no Origin and no session. */
export async function deliver(event: unknown, options: Delivery = {}) {
  const id = options.id ?? `msg_${crypto.randomUUID()}`;
  const timestamp = options.timestamp ?? nowSeconds();
  const body = JSON.stringify(event);
  const signature =
    options.signature ?? (await signWebhook(options.key ?? KEY, id, timestamp, body));
  const res = await callWith(options.overrides ?? BILLING, WEBHOOK, {
    method: 'POST',
    origin: null,
    body,
    headers: {
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': signature,
    },
  });
  return { status: res.status, body: (await res.json()) as { error?: { code: string } } };
}

export function subscriptionEvent(
  type: string,
  fields: {
    schoolId?: string;
    subId: string;
    status: string;
    productId?: string;
    at?: string;
    userId?: string;
  },
) {
  return {
    business_id: 'bus_test',
    type,
    timestamp: fields.at ?? new Date().toISOString(),
    data: {
      subscription_id: fields.subId,
      status: fields.status,
      product_id: fields.productId ?? PRO_MONTHLY,
      customer: { customer_id: 'cus_1', email: 'payer@example.test', name: 'Payer' },
      metadata: fields.schoolId
        ? { school_id: fields.schoolId, ...(fields.userId && { user_id: fields.userId }) }
        : {},
      next_billing_date: '2027-01-11T00:00:00Z',
      cancel_at_next_billing_date: false,
      recurring_pre_tax_amount: 199900,
      currency: 'INR',
    },
  };
}

export function paymentEvent(
  type: string,
  fields: { paymentId: string; schoolId?: string; subId?: string; sessionId?: string },
) {
  return {
    business_id: 'bus_test',
    type,
    timestamp: new Date().toISOString(),
    data: {
      payment_id: fields.paymentId,
      status: type.slice('payment.'.length),
      total_amount: 235882,
      currency: 'INR',
      subscription_id: fields.subId ?? null,
      checkout_session_id: fields.sessionId ?? null,
      metadata: fields.schoolId ? { school_id: fields.schoolId } : {},
      created_at: new Date().toISOString(),
    },
  };
}

export async function planOf(schoolId: string) {
  return env.DB.prepare(
    'select plan_key, status, source, subscription_id from school_plans where school_id = ?',
  )
    .bind(schoolId)
    .first<{ plan_key: string; status: string; source: string; subscription_id: string | null }>();
}

export async function budgetOf(schoolId: string) {
  const row = await env.DB.prepare(
    'select monthly_limit_micros as m from ai_budgets where school_id = ?',
  )
    .bind(schoolId)
    .first<{ m: number }>();
  return row?.m;
}

/** A new school with an owner, a teacher and the default US$5 AI allowance. */
export async function freshSchool() {
  const owner = crypto.randomUUID();
  const teacher = crypto.randomUUID();
  const school = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare('insert into users (id, email) values (?, ?), (?, ?)').bind(
      owner,
      `owner-${owner}@example.test`,
      teacher,
      `teacher-${teacher}@example.test`,
    ),
    env.DB.prepare('insert into schools (id, name, slug, created_by) values (?, ?, ?, ?)').bind(
      school,
      'Billing School',
      `billing-${school.slice(0, 8)}`,
      owner,
    ),
    env.DB.prepare(
      "insert into memberships (school_id, user_id, role) values (?, ?, 'owner'), (?, ?, 'teacher')",
    ).bind(school, owner, school, teacher),
    env.DB.prepare(
      'insert into ai_budgets (school_id, monthly_limit_micros) values (?, 5000000)',
    ).bind(school),
  ]);
  return { school, owner, teacher };
}
