import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { TOLERANCE_SECONDS, verifyWebhook } from '../src/billing/signature';
import {
  BILLING,
  budgetOf,
  deliver,
  freshSchool,
  KEY,
  nowSeconds,
  PRO_YEARLY,
  paymentEvent,
  planOf,
  subscriptionEvent,
} from './billing-support';

const count = async (table: string, schoolId: string) =>
  (
    await env.DB.prepare(`select count(*) as n from ${table} where school_id = ?`)
      .bind(schoolId)
      .first<{ n: number }>()
  )?.n ?? 0;

describe('webhook signature (Standard Webhooks)', () => {
  const body = '{"type":"payment.succeeded"}';
  const headersFor = async (id: string, ts: number, signature?: string) => {
    const { signWebhook } = await import('../src/billing/signature');
    return new Headers({
      'webhook-id': id,
      'webhook-timestamp': String(ts),
      'webhook-signature': signature ?? (await signWebhook(KEY, id, ts, body)),
    });
  };

  it('accepts a valid signature, also among several', async () => {
    const ts = nowSeconds();
    const good = await headersFor('msg_1', ts);
    expect(await verifyWebhook(KEY, good, body)).toEqual({ id: 'msg_1', timestamp: ts });
    const several = await headersFor(
      'msg_1',
      ts,
      `v1,AAAA ${good.get('webhook-signature')} v2,zzz`,
    );
    await expect(verifyWebhook(KEY, several, body)).resolves.toBeTruthy();
  });

  it('refuses a bad signature, another key, a changed body or a changed id', async () => {
    const ts = nowSeconds();
    const good = await headersFor('msg_2', ts);
    const other = crypto.getRandomValues(new Uint8Array(32));
    await expect(verifyWebhook(other, good, body)).rejects.toMatchObject({ code: 'bad_signature' });
    await expect(verifyWebhook(KEY, good, `${body} `)).rejects.toMatchObject({
      code: 'bad_signature',
    });
    const moved = new Headers(good);
    moved.set('webhook-id', 'msg_3');
    await expect(verifyWebhook(KEY, moved, body)).rejects.toMatchObject({ code: 'bad_signature' });
    const garbage = await headersFor('msg_2', ts, 'v1,not-base64!!');
    await expect(verifyWebhook(KEY, garbage, body)).rejects.toMatchObject({
      code: 'bad_signature',
    });
    await expect(verifyWebhook(KEY, new Headers(), body)).rejects.toMatchObject({
      code: 'bad_signature',
    });
  });

  it('refuses timestamps more than five minutes away, either way', async () => {
    const now = nowSeconds();
    const old = await headersFor('msg_4', now - TOLERANCE_SECONDS - 1);
    await expect(verifyWebhook(KEY, old, body, now)).rejects.toMatchObject({
      code: 'stale_webhook',
    });
    const future = await headersFor('msg_5', now + TOLERANCE_SECONDS + 1);
    await expect(verifyWebhook(KEY, future, body, now)).rejects.toMatchObject({
      code: 'stale_webhook',
    });
    const edge = await headersFor('msg_6', now - TOLERANCE_SECONDS);
    await expect(verifyWebhook(KEY, edge, body, now)).resolves.toBeTruthy();
  });
});

describe('Dodo webhook', () => {
  it('activates the plan and its AI allowance from subscription.active', async () => {
    const { school, owner } = await freshSchool();
    await env.DB.prepare(
      "insert into billing_checkouts (id, school_id, user_id, plan_key, billing_interval) values (?, ?, ?, 'pro', 'monthly')",
    )
      .bind(`cks_${school}`, school, owner)
      .run();
    const event = subscriptionEvent('subscription.active', {
      schoolId: school,
      subId: `sub_${school}`,
      status: 'active',
      userId: owner,
    });
    const res = await deliver(event);
    expect(res).toEqual({ status: 200, body: { received: true } });
    expect(await planOf(school)).toEqual({
      plan_key: 'pro',
      status: 'active',
      source: 'dodo',
      subscription_id: `sub_${school}`,
    });
    expect(await budgetOf(school)).toBe(50_000_000);
    const sub = await env.DB.prepare('select * from subscriptions where id = ?')
      .bind(`sub_${school}`)
      .first<Record<string, unknown>>();
    expect(sub).toMatchObject({ school_id: school, status: 'active', started_by: owner });
    const checkout = await env.DB.prepare('select status from billing_checkouts where id = ?')
      .bind(`cks_${school}`)
      .first<{ status: string }>();
    expect(checkout?.status).toBe('completed');
  });

  it('applies a delivery once: a retry or replay of the same webhook-id changes nothing', async () => {
    const { school } = await freshSchool();
    const id = `msg_${crypto.randomUUID()}`;
    const event = subscriptionEvent('subscription.active', {
      schoolId: school,
      subId: `sub_${school}`,
      status: 'active',
    });
    expect((await deliver(event, { id })).status).toBe(200);
    // An operator moves the school back; replaying the old delivery must not undo that.
    await env.DB.prepare("update school_plans set plan_key = 'starter' where school_id = ?")
      .bind(school)
      .run();
    expect((await deliver(event, { id })).status).toBe(200);
    expect((await planOf(school))?.plan_key).toBe('starter');
    expect(await count('billing_events', school)).toBe(1);
  });

  it('refuses unsigned, wrongly signed and stale deliveries without writing', async () => {
    const { school } = await freshSchool();
    const event = subscriptionEvent('subscription.active', {
      schoolId: school,
      subId: `sub_${school}`,
      status: 'active',
    });
    const wrongKey = crypto.getRandomValues(new Uint8Array(32));
    expect((await deliver(event, { key: wrongKey })).body.error?.code).toBe('bad_signature');
    expect((await deliver(event, { signature: '' })).status).toBe(401);
    const stale = await deliver(event, { timestamp: nowSeconds() - 600 });
    expect(stale).toMatchObject({ status: 401, body: { error: { code: 'stale_webhook' } } });
    expect(await planOf(school)).toBeNull();
    expect(await count('billing_events', school)).toBe(0);
  });

  it('answers 503 while payment is not set up, without reading the event', async () => {
    const event = subscriptionEvent('subscription.active', { subId: 'sub_x', status: 'active' });
    const res = await deliver(event, { overrides: { ...BILLING, DODO_WEBHOOK_SECRET: '' } });
    expect(res).toMatchObject({ status: 503, body: { error: { code: 'billing_off' } } });
  });

  it('holds on on_hold, and returns to the free plan when cancelled', async () => {
    const { school } = await freshSchool();
    const subId = `sub_${school}`;
    // One clock reading: event times must keep their order however slow the run is.
    const base = Date.now();
    const at = (s: number) => new Date(base + s * 1000).toISOString();
    const send = (type: string, status: string, s: number) =>
      deliver(
        subscriptionEvent(type, {
          schoolId: school,
          subId,
          status,
          productId: PRO_YEARLY,
          at: at(s),
        }),
      );
    await send('subscription.active', 'active', 0);
    await send('subscription.on_hold', 'on_hold', 1);
    expect(await planOf(school)).toMatchObject({ plan_key: 'pro', status: 'on_hold' });
    expect(await budgetOf(school)).toBe(50_000_000);
    await send('subscription.renewed', 'active', 2);
    expect(await planOf(school)).toMatchObject({ plan_key: 'pro', status: 'active' });
    await send('subscription.cancelled', 'cancelled', 3);
    expect(await planOf(school)).toMatchObject({ plan_key: 'starter', subscription_id: null });
    expect(await budgetOf(school)).toBe(5_000_000);
    // A late, older renewal does not bring the plan back.
    expect((await send('subscription.renewed', 'active', 2)).status).toBe(200);
    expect((await planOf(school))?.plan_key).toBe('starter');
  });

  it('finds the school of an event without metadata by its subscription', async () => {
    const { school } = await freshSchool();
    const subId = `sub_${school}`;
    await deliver(
      subscriptionEvent('subscription.active', { schoolId: school, subId, status: 'active' }),
    );
    await deliver(subscriptionEvent('subscription.failed', { subId, status: 'failed' }));
    expect((await planOf(school))?.plan_key).toBe('starter');
  });

  it('asks Dodo to retry an event for our product it cannot place yet', async () => {
    const res = await deliver(
      subscriptionEvent('subscription.active', { subId: 'sub_nowhere', status: 'active' }),
    );
    expect(res).toMatchObject({ status: 409, body: { error: { code: 'billing_unplaced' } } });
  });

  it('ignores products that are not ours and event types it does not handle', async () => {
    const { school } = await freshSchool();
    const other = subscriptionEvent('subscription.active', {
      schoolId: school,
      subId: `sub_${school}`,
      status: 'active',
      productId: 'pdt_someone_else',
    });
    expect((await deliver(other)).status).toBe(200);
    expect((await deliver({ type: 'dispute.opened', data: {} })).status).toBe(200);
    expect(await planOf(school)).toBeNull();
  });

  it('records payments by metadata or checkout session, and refunds', async () => {
    const { school, owner } = await freshSchool();
    const session = `cks_${crypto.randomUUID()}`;
    await env.DB.prepare(
      "insert into billing_checkouts (id, school_id, user_id, plan_key, billing_interval) values (?, ?, ?, 'pro', 'monthly')",
    )
      .bind(session, school, owner)
      .run();
    const paid = `pay_${crypto.randomUUID()}`;
    await deliver(paymentEvent('payment.succeeded', { paymentId: paid, sessionId: session }));
    const failed = `pay_${crypto.randomUUID()}`;
    await deliver(paymentEvent('payment.failed', { paymentId: failed, schoolId: school }));
    const rows = await env.DB.prepare(
      'select id, status, amount_minor from payments where school_id = ? order by status',
    )
      .bind(school)
      .all<{ id: string; status: string; amount_minor: number }>();
    expect(rows.results).toEqual([
      { id: failed, status: 'failed', amount_minor: 235882 },
      { id: paid, status: 'succeeded', amount_minor: 235882 },
    ]);
    await deliver({ type: 'refund.succeeded', data: { payment_id: paid, refund_id: 'ref_1' } });
    const refunded = await env.DB.prepare('select status from payments where id = ?')
      .bind(paid)
      .first<{ status: string }>();
    expect(refunded?.status).toBe('refunded');
    // A payment nobody can place is acknowledged and dropped.
    expect(
      (await deliver(paymentEvent('payment.succeeded', { paymentId: 'pay_unplaced_1' }))).status,
    ).toBe(200);
  });

  it('refuses unreadable events with 400', async () => {
    expect((await deliver({ hello: 'world' })).status).toBe(400);
    const bad = await deliver({ type: 'subscription.active', data: { subscription_id: 1 } });
    expect(bad.status).toBe(400);
  });
});
