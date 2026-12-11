import { env } from 'cloudflare:workers';
import type { AdminBillingResponse, BillingResponse } from '@kiwiteach/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as z from 'zod';
import {
  BILLING,
  budgetOf,
  DODO_BASE,
  deliver,
  freshSchool,
  PRO_MONTHLY,
  planOf,
  subscriptionEvent,
} from './billing-support';
import { TEST_ORIGIN } from './constants';
import { callAs, callWith, type ErrorJson, seed, sessionFor } from './support';

type Billing = z.infer<typeof BillingResponse>;

afterEach(() => vi.restoreAllMocks());

/** Fakes Dodo's checkout endpoint and records what was sent. */
function fakeDodo(
  answer = () =>
    Response.json({
      session_id: 'cks_test_session_1',
      checkout_url: 'https://checkout.dodo.test/s/1',
    }),
) {
  const sent: { url: string; auth: string | null; body: Record<string, unknown> }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(DODO_BASE)) throw new Error(`unexpected fetch ${url}`);
    const headers = new Headers(init?.headers);
    sent.push({ url, auth: headers.get('authorization'), body: JSON.parse(String(init?.body)) });
    return answer();
  });
  return sent;
}

async function as(
  userId: string,
  path: string,
  options: { method?: string; body?: unknown } = {},
  overrides = BILLING,
) {
  const res = await callWith(overrides, path, { ...options, session: await sessionFor(userId) });
  return { status: res.status, body: (await res.json()) as unknown };
}

const checkout = (schoolId: string) => `/api/schools/${schoolId}/billing/checkout`;

describe('plan & billing for a school', () => {
  it('shows the free plan, usage and what can be bought', async () => {
    const res = await as(seed.users.aOwner, `/api/schools/${seed.schoolA}/billing`);
    expect(res.status).toBe(200);
    const body = res.body as Billing;
    expect(body.checkoutEnabled).toBe(true);
    expect(body.plan).toMatchObject({ key: 'starter', source: 'default', status: 'active' });
    expect(body.usage.staff).toBe(3);
    expect(body.purchasable).toEqual([
      { plan: 'pro', interval: 'monthly' },
      { plan: 'pro', interval: 'yearly' },
    ]);
  });

  it('hides checkout when payment is half set up, and the app keeps working', async () => {
    const half = { ...BILLING, DODO_API_KEY: '' };
    const res = await as(seed.users.aOwner, `/api/schools/${seed.schoolA}/billing`, {}, half);
    expect(res.status).toBe(200);
    expect((res.body as Billing).checkoutEnabled).toBe(false);
    expect((res.body as Billing).purchasable).toEqual([]);
    const buy = await as(
      seed.users.aOwner,
      checkout(seed.schoolA),
      { method: 'POST', body: { plan: 'pro', interval: 'monthly' } },
      half,
    );
    expect((buy.body as ErrorJson).error.code).toBe('billing_off');
    const me = await callAs(seed.users.aOwner, '/api/me');
    expect(me.status).toBe(200);
  });

  it('lets only owners and admins see billing; other schools get 404', async () => {
    const path = `/api/schools/${seed.schoolA}/billing`;
    expect((await as(seed.users.aTeacher, path)).status).toBe(403);
    expect((await as(seed.users.aStudent, path)).status).toBe(403);
    expect((await as(seed.users.bOwner, path)).status).toBe(404);
    expect((await as(seed.users.outsider, path)).status).toBe(404);
  });
});

describe('checkout', () => {
  it('creates a Dodo checkout with the school and user in its metadata', async () => {
    const { school, owner } = await freshSchool();
    const sent = fakeDodo();
    const res = await as(owner, checkout(school), {
      method: 'POST',
      body: { plan: 'pro', interval: 'monthly' },
    });
    expect(res).toEqual({ status: 200, body: { url: 'https://checkout.dodo.test/s/1' } });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe(`${DODO_BASE}/checkouts`);
    expect(sent[0]?.auth).toBe('Bearer test-dodo-key');
    expect(sent[0]?.body).toMatchObject({
      product_cart: [{ product_id: PRO_MONTHLY, quantity: 1 }],
      metadata: { school_id: school, user_id: owner, plan: 'pro', interval: 'monthly' },
      return_url: `${TEST_ORIGIN}/app/settings/billing?checkout=done`,
    });
    // The return page waits for the webhook: the plan does not change on return.
    const after = (await as(owner, `/api/schools/${school}/billing`)).body as Billing;
    expect(after.plan.key).toBe('starter');
    expect(after.pending).toMatchObject({ plan: 'pro' });
    await deliver(
      subscriptionEvent('subscription.active', {
        schoolId: school,
        subId: `sub_${school}`,
        status: 'active',
      }),
    );
    const done = (await as(owner, `/api/schools/${school}/billing`)).body as Billing;
    expect(done.plan).toMatchObject({ key: 'pro', source: 'dodo', interval: 'monthly' });
    expect(done.pending).toBeNull();
    expect(done.purchasable).toEqual([]);
    // Bought: a second checkout is refused.
    const again = await as(owner, checkout(school), {
      method: 'POST',
      body: { plan: 'pro', interval: 'yearly' },
    });
    expect((again.body as ErrorJson).error.code).toBe('already_on_plan');
  });

  it('refuses teachers (403), other schools (404) and plans not sold online', async () => {
    const { school, teacher } = await freshSchool();
    const sent = fakeDodo();
    const body = { plan: 'pro', interval: 'monthly' };
    expect((await as(teacher, checkout(school), { method: 'POST', body })).status).toBe(403);
    expect((await as(seed.users.bOwner, checkout(school), { method: 'POST', body })).status).toBe(
      404,
    );
    expect((await as(seed.users.outsider, checkout(school), { method: 'POST', body })).status).toBe(
      404,
    );
    const custom = await as(seed.users.aOwner, checkout(seed.schoolA), {
      method: 'POST',
      body: { plan: 'enterprise', interval: 'monthly' },
    });
    expect((custom.body as ErrorJson).error.code).toBe('plan_not_for_sale');
    expect(sent).toHaveLength(0);
  });

  it('answers 502 when Dodo refuses, and records nothing', async () => {
    const { school, owner } = await freshSchool();
    fakeDodo(() => new Response('{"message":"bad"}', { status: 422 }));
    const res = await as(owner, checkout(school), {
      method: 'POST',
      body: { plan: 'pro', interval: 'yearly' },
    });
    expect((res.body as ErrorJson).error.code).toBe('billing_unavailable');
    const open = await env.DB.prepare(
      'select count(*) as n from billing_checkouts where school_id = ?',
    )
      .bind(school)
      .first<{ n: number }>();
    expect(open?.n).toBe(0);
  });
});

describe('operator billing', () => {
  const operator = crypto.randomUUID();
  const makeOperator = async () => {
    await sessionFor(operator);
    await env.DB.prepare(
      "insert or ignore into platform_roles (user_id, role) values (?, 'operator')",
    )
      .bind(operator)
      .run();
  };

  it('sets a plan by hand with its entitlements and an audit note', async () => {
    await makeOperator();
    const { school } = await freshSchool();
    const path = `/api/admin/schools/${school}/plan`;
    const body = { plan: 'enterprise', note: 'Signed contract' };
    expect((await as(seed.users.aOwner, path, { method: 'PATCH', body })).status).toBe(403);
    expect((await as(operator, path, { method: 'PATCH', body })).status).toBe(200);
    expect(await planOf(school)).toMatchObject({ plan_key: 'enterprise', source: 'operator' });
    expect(await budgetOf(school)).toBe(200_000_000);
    const audit = await env.DB.prepare(
      "select target, meta from audit_log where school_id = ? and action = 'platform.plan'",
    )
      .bind(school)
      .first<{ target: string; meta: string }>();
    expect(audit?.target).toBe('enterprise');
    expect(JSON.parse(audit?.meta ?? '{}')).toEqual({ from: null, note: 'Signed contract' });
    const missing = await as(operator, `/api/admin/schools/${crypto.randomUUID()}/plan`, {
      method: 'PATCH',
      body,
    });
    expect(missing.status).toBe(404);
  });

  it('lists subscriptions and payments and notes refunds', async () => {
    await makeOperator();
    const { school } = await freshSchool();
    await deliver(
      subscriptionEvent('subscription.active', {
        schoolId: school,
        subId: `sub_${school}`,
        status: 'active',
      }),
    );
    const paymentId = `pay_${school}`;
    await env.DB.prepare(
      "insert into payments (id, school_id, status, amount_minor, currency) values (?, ?, 'succeeded', 199900, 'INR')",
    )
      .bind(paymentId, school)
      .run();
    const list = await as(operator, `/api/admin/billing?schoolId=${school}`);
    const body = list.body as z.infer<typeof AdminBillingResponse>;
    expect(body.subscriptions).toMatchObject([{ schoolId: school, plan: 'pro', status: 'active' }]);
    expect(body.payments).toMatchObject([{ id: paymentId, schoolName: 'Billing School' }]);
    expect((await as(seed.users.aOwner, '/api/admin/billing')).status).toBe(403);
    const note = `/api/admin/billing/payments/${paymentId}/refund-note`;
    expect(
      (await as(operator, note, { method: 'POST', body: { note: 'Refunded: duplicate' } })).status,
    ).toBe(200);
    const row = await env.DB.prepare(
      'select refund_note, refund_noted_by from payments where id = ?',
    )
      .bind(paymentId)
      .first();
    expect(row).toEqual({ refund_note: 'Refunded: duplicate', refund_noted_by: operator });
  });

  it("grants a plan's banks to every school on it, and takes them away on downgrade", async () => {
    await makeOperator();
    const { school } = await freshSchool();
    const kb = crypto.randomUUID();
    await env.DB.prepare(
      "insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Pro bank', '2026-01-01', 0)",
    )
      .bind(kb)
      .run();
    const set = await as(operator, '/api/admin/plan-banks/pro', {
      method: 'PATCH',
      body: { kbIds: [kb] },
    });
    expect(set.status).toBe(200);
    const banks = async () =>
      (
        await env.DB.prepare(
          'select kb_id from school_question_banks where school_id = ? and kb_id = ?',
        )
          .bind(school, kb)
          .all()
      ).results.length;
    expect(await banks()).toBe(0);
    await as(operator, `/api/admin/schools/${school}/plan`, {
      method: 'PATCH',
      body: { plan: 'pro', note: 'Trial month' },
    });
    expect(await banks()).toBe(1);
    await as(operator, `/api/admin/schools/${school}/plan`, {
      method: 'PATCH',
      body: { plan: 'starter', note: 'Trial ended' },
    });
    expect(await banks()).toBe(0);
    const listed = await as(operator, '/api/admin/plan-banks');
    expect(listed.body).toMatchObject({
      plans: expect.arrayContaining([{ plan: 'pro', kbIds: [kb] }]),
    });
  });
});
