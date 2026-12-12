import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { BillingInterval, PlanKey } from '@kiwiteach/shared';
import type { Compilable } from 'kysely';
import * as z from 'zod';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { asBillingWebhook, inBillingSchool } from '../lib/tenant';
import { log } from '../log';
import { currentPlan, planStatements } from './apply';
import type { BillingConfig } from './settings';
import { productsFor } from './tiers';

/**
 * Applies one verified Dodo webhook event (shapes as in the old app's
 * api/dodo-webhook.ts): records the subscription or payment, changes the
 * school's plan and entitlements, and marks the delivery as done, all in one
 * D1 batch. A delivery id seen before changes nothing.
 */

/** Dodo's ids (pay_…, sub_…) are long and random: the guard finds rows by them. */
const Id = z.string().min(10).max(64);
const Name = z.string().min(1).max(64);
const Metadata = z.record(z.string(), z.string()).nullish();
const Time = z.string().nullish();

const Envelope = z.object({
  type: z.string().min(1).max(64),
  timestamp: Time,
  data: z.unknown(),
});

const SubscriptionData = z.object({
  subscription_id: Id,
  status: z.enum(['pending', 'active', 'on_hold', 'cancelled', 'failed', 'expired']),
  product_id: Name,
  customer: z.object({ customer_id: Name.nullish() }).nullish(),
  metadata: Metadata,
  next_billing_date: Time,
  cancel_at_next_billing_date: z.boolean().nullish(),
  recurring_pre_tax_amount: z.number().int().nonnegative().nullish(),
  currency: z.string().length(3).nullish(),
});

const PaymentData = z.object({
  payment_id: Id,
  status: z
    .string()
    .regex(/^[a-z_]{1,40}$/)
    .nullish(),
  total_amount: z.number().int().nonnegative(),
  currency: z.string().length(3),
  subscription_id: Id.nullish(),
  checkout_session_id: z.string().min(10).max(128).nullish(),
  metadata: Metadata,
  created_at: Time,
});

const RefundData = z.object({ payment_id: Id });

const SUBSCRIPTION_EVENTS = new Set([
  'subscription.active',
  'subscription.renewed',
  'subscription.updated',
  'subscription.plan_changed',
  'subscription.on_hold',
  'subscription.cancelled',
  'subscription.failed',
  'subscription.expired',
]);
const PAYMENT_EVENTS = new Set([
  'payment.succeeded',
  'payment.failed',
  'payment.processing',
  'payment.cancelled',
]);

export type Outcome = 'applied' | 'duplicate' | 'ignored';

const seconds = (iso: string | null | undefined) => {
  const ms = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The school an event belongs to: its metadata, else a row we already hold. */
async function schoolOf(
  env: Bindings,
  metadata: Record<string, string> | null | undefined,
  find: (db: TenantDb) => Promise<string | undefined>,
): Promise<string | null> {
  const named = metadata?.school_id;
  if (named && UUID.test(named)) {
    const school = await inBillingSchool(env, named, (db) =>
      db.query.selectFrom('schools').select('id').where('id', '=', named).executeTakeFirst(),
    );
    if (school) return school.id;
  }
  return (await asBillingWebhook(env, find)) ?? null;
}

/** Runs the batch plus the delivery record; a repeated delivery id is a duplicate. */
async function commit(
  db: TenantDb,
  schoolId: string,
  delivery: { id: string; type: string },
  statements: Compilable<unknown>[],
): Promise<Outcome> {
  const seen = await db.query
    .selectFrom('billing_events')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('id', '=', delivery.id)
    .executeTakeFirst();
  if (seen) return 'duplicate';
  try {
    await db.batch([
      db.query
        .insertInto('billing_events')
        .values({ id: delivery.id, school_id: schoolId, type: delivery.type }),
      ...statements,
    ]);
    return 'applied';
  } catch (err) {
    // Two deliveries of the same event at once: the second one loses here.
    if (constraintOf(err)?.detail.includes('billing_events.id')) return 'duplicate';
    throw err;
  }
}

async function onSubscription(
  env: Bindings,
  config: BillingConfig,
  delivery: { id: string; type: string; at: number },
  raw: unknown,
): Promise<Outcome> {
  const data = SubscriptionData.parse(raw);
  const products = await asBillingWebhook(env, (db) => productsFor(db, config, false));
  const product = products.find((p) => p.productId === data.product_id);
  if (!product) {
    log('warn', 'billing_unknown_product', { type: delivery.type });
    return 'ignored';
  }
  const subId = data.subscription_id;
  const schoolId = await schoolOf(env, data.metadata, async (db) => {
    const row = await db.query
      .selectFrom('subscriptions')
      .select('school_id')
      .where('id', '=', subId)
      .executeTakeFirst();
    return row?.school_id;
  });
  if (!schoolId) {
    // Ours, but we cannot tell whose yet: answer an error so Dodo retries.
    throw new ApiError(409, 'billing_unplaced', 'Event not placed yet.');
  }
  return inBillingSchool(env, schoolId, async (db) => {
    const existing = await db.query
      .selectFrom('subscriptions')
      .select(['school_id', 'event_at'])
      .where('id', '=', subId)
      .executeTakeFirst();
    if (existing && existing.school_id !== schoolId) {
      log('error', 'billing_school_mismatch', { type: delivery.type });
      return 'ignored';
    }
    const statements: Compilable<unknown>[] = [];
    const stale = existing !== undefined && existing.event_at > delivery.at;
    if (!stale) {
      const renewsAt = seconds(data.next_billing_date);
      const fields = {
        plan_key: product.plan,
        billing_interval: product.interval,
        status: data.status,
        product_id: data.product_id,
        customer_id: data.customer?.customer_id ?? null,
        renews_at: renewsAt,
        cancel_at_period_end: data.cancel_at_next_billing_date ? 1 : 0,
        amount_minor: data.recurring_pre_tax_amount ?? null,
        currency: data.currency ?? null,
        event_at: delivery.at,
        updated_at: Math.floor(Date.now() / 1000),
      };
      const startedBy = data.metadata?.user_id;
      statements.push(
        db.query
          .insertInto('subscriptions')
          .values({
            id: subId,
            school_id: schoolId,
            started_by: startedBy && UUID.test(startedBy) ? startedBy : null,
            ...fields,
          })
          .onConflict((oc) => oc.column('id').doUpdateSet(fields)),
      );
      statements.push(
        ...(await entitlements(db, schoolId, subId, data.status, {
          plan: product.plan,
          interval: product.interval,
          renewsAt,
          cancelAtPeriodEnd: data.cancel_at_next_billing_date ?? false,
        })),
      );
    }
    return commit(db, schoolId, delivery, statements);
  });
}

/** What a subscription's new status does to the school's plan. */
async function entitlements(
  db: TenantDb,
  schoolId: string,
  subId: string,
  status: z.infer<typeof SubscriptionData>['status'],
  bought: {
    plan: PlanKey;
    interval: BillingInterval;
    renewsAt: number | null;
    cancelAtPeriodEnd: boolean;
  },
): Promise<Compilable<unknown>[]> {
  const was = await currentPlan(db, schoolId);
  const ours = was?.source === 'dodo' && was.subscription_id === subId;
  switch (status) {
    case 'active': {
      const done = db.query
        .updateTable('billing_checkouts')
        .set({ status: 'completed' })
        .where('school_id', '=', schoolId)
        .where('status', '=', 'open');
      return [
        ...(await planStatements(db, schoolId, was, {
          ...bought,
          source: 'dodo',
          subscriptionId: subId,
        })),
        done,
      ];
    }
    case 'on_hold':
      return ours
        ? planStatements(db, schoolId, was, {
            ...bought,
            source: 'dodo',
            status: 'on_hold',
            subscriptionId: subId,
          })
        : [];
    case 'cancelled':
    case 'failed':
    case 'expired':
      return ours ? planStatements(db, schoolId, was, { plan: 'starter', source: 'dodo' }) : [];
    default:
      return [];
  }
}

async function onPayment(
  env: Bindings,
  delivery: { id: string; type: string },
  raw: unknown,
  refund: boolean,
): Promise<Outcome> {
  const data = refund ? null : PaymentData.parse(raw);
  const paymentId = data?.payment_id ?? RefundData.parse(raw).payment_id;
  const schoolId = await schoolOf(env, data?.metadata, async (db) => {
    const paid = await db.query
      .selectFrom('payments')
      .select('school_id')
      .where('id', '=', paymentId)
      .executeTakeFirst();
    if (paid || !data) return paid?.school_id;
    const subId = data.subscription_id;
    const sub = subId
      ? await db.query
          .selectFrom('subscriptions')
          .select('school_id')
          .where('id', '=', subId)
          .executeTakeFirst()
      : undefined;
    if (sub || !data.checkout_session_id) return sub?.school_id;
    const checkout = await db.query
      .selectFrom('billing_checkouts')
      .select('school_id')
      .where('id', '=', data.checkout_session_id)
      .executeTakeFirst();
    return checkout?.school_id;
  });
  if (!schoolId) {
    // A payment for something other than a school plan (or not ours).
    log('warn', 'billing_payment_unplaced', { type: delivery.type });
    return 'ignored';
  }
  return inBillingSchool(env, schoolId, async (db) => {
    const existing = await db.query
      .selectFrom('payments')
      .select('school_id')
      .where('id', '=', paymentId)
      .executeTakeFirst();
    if (existing && existing.school_id !== schoolId) return 'ignored';
    const now = Math.floor(Date.now() / 1000);
    if (!data) {
      return commit(db, schoolId, delivery, [
        db.query
          .updateTable('payments')
          .set({ status: 'refunded', updated_at: now })
          .where('school_id', '=', schoolId)
          .where('id', '=', paymentId),
      ]);
    }
    const fields = {
      status: data.status ?? delivery.type.slice('payment.'.length),
      amount_minor: data.total_amount,
      currency: data.currency,
      subscription_id: data.subscription_id ?? null,
      updated_at: now,
    };
    return commit(db, schoolId, delivery, [
      db.query
        .insertInto('payments')
        .values({
          id: paymentId,
          school_id: schoolId,
          created_at: seconds(data.created_at) ?? now,
          ...fields,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet(fields)),
    ]);
  });
}

export async function applyEvent(
  env: Bindings,
  config: BillingConfig,
  delivery: { id: string; timestamp: number },
  body: string,
): Promise<Outcome> {
  let envelope: z.infer<typeof Envelope>;
  try {
    envelope = Envelope.parse(JSON.parse(body));
  } catch {
    throw new ApiError(400, 'bad_request', 'Unreadable event.');
  }
  const event = {
    id: delivery.id,
    type: envelope.type,
    at: seconds(envelope.timestamp) ?? delivery.timestamp,
  };
  try {
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      return await onSubscription(env, config, event, envelope.data);
    }
    if (PAYMENT_EVENTS.has(event.type)) return await onPayment(env, event, envelope.data, false);
    if (event.type === 'refund.succeeded') return await onPayment(env, event, envelope.data, true);
  } catch (err) {
    if (err instanceof z.ZodError) {
      log('warn', 'billing_event_unreadable', { type: event.type });
      throw new ApiError(400, 'bad_request', 'Unreadable event.');
    }
    throw err;
  }
  return 'ignored';
}
