import { budgetMonth, type TenantDb } from '@kiwiteach/db';
import { CheckoutBody, DEFAULT_PLAN, routes, SchoolParams } from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { createCheckout } from '../billing/dodo';
import { applyEvent } from '../billing/events';
import type { BillingConfig } from '../billing/settings';
import { verifyWebhook } from '../billing/signature';
import { offeredPlans, productsFor } from '../billing/tiers';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { log } from '../log';

/**
 * Plan & billing (decision 0017): a school's plan and usage, Dodo checkout for
 * owners and admins, and Dodo's signed webhook, the only thing that changes a
 * bought plan. The browser's return from checkout proves nothing.
 */

const DAY = 24 * 60 * 60;

/** Server-to-server routes that prove themselves by signature, not origin or session. */
export const SIGNED_WEBHOOKS = [routes.dodoWebhook.path];
const STAFF_ROLES = ['owner', 'admin', 'teacher'] as const;

function billingOf(c: Context<AppEnv>): BillingConfig {
  const billing = c.var.config.billing;
  if (!billing) throw new ApiError(503, 'billing_off', 'Online payment is not available.');
  return billing;
}

async function planRow(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_plans')
    .select([
      'plan_key',
      'status',
      'source',
      'billing_interval',
      'subscription_id',
      'renews_at',
      'cancel_at_period_end',
    ])
    .where('school_id', '=', schoolId)
    .executeTakeFirst();
}

async function usageOf(db: TenantDb, schoolId: string) {
  const [staff, students, budget, spend] = await Promise.all([
    db.query
      .selectFrom('memberships')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .where('status', '=', 'active')
      .where('role', 'in', STAFF_ROLES)
      .executeTakeFirst(),
    db.query
      .selectFrom('school_students')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .executeTakeFirst(),
    db.query
      .selectFrom('ai_budgets')
      .select('monthly_limit_micros')
      .where('school_id', '=', schoolId)
      .executeTakeFirst(),
    db.query
      .selectFrom('ai_spend')
      .select('spent_micros')
      .where('school_id', '=', schoolId)
      .where('month', '=', budgetMonth())
      .executeTakeFirst(),
  ]);
  return {
    staff: Number(staff?.n ?? 0),
    students: Number(students?.n ?? 0),
    aiSpentMicros: spend?.spent_micros ?? 0,
    aiLimitMicros: budget?.monthly_limit_micros ?? 0,
  };
}

/** A school can buy online when it has no live subscription and wants a different plan. */
async function buyable(
  db: TenantDb,
  billing: BillingConfig | null,
  row: Awaited<ReturnType<typeof planRow>>,
) {
  if (!billing) return [];
  if (row?.source === 'dodo' && row.subscription_id) return [];
  const current = row?.plan_key ?? DEFAULT_PLAN;
  return (await productsFor(db, billing, true))
    .filter((p) => p.plan !== current)
    .map((p) => ({ plan: p.plan, interval: p.interval }));
}

export const billingRoutes = new Hono<AppEnv>()
  .get(routes.schoolBilling.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const billing = c.var.config.billing;
    const body = await inSchool(c, schoolId, 'billing.manage', async (db) => {
      const since = Math.floor(Date.now() / 1000) - DAY;
      const [row, usage, pending, payments] = await Promise.all([
        planRow(db, schoolId),
        usageOf(db, schoolId),
        db.query
          .selectFrom('billing_checkouts')
          .select(['plan_key', 'created_at'])
          .where('school_id', '=', schoolId)
          .where('status', '=', 'open')
          .where('created_at', '>=', since)
          .orderBy('created_at', 'desc')
          .limit(1)
          .executeTakeFirst(),
        db.query
          .selectFrom('payments')
          .select(['id', 'status', 'amount_minor', 'currency', 'created_at', 'refund_note'])
          .where('school_id', '=', schoolId)
          .orderBy('created_at', 'desc')
          .limit(10)
          .execute(),
      ]);
      return {
        checkoutEnabled: billing !== null,
        plan: {
          key: row?.plan_key ?? DEFAULT_PLAN,
          status: row?.status ?? 'active',
          source: row?.source ?? 'default',
          interval: row?.billing_interval ?? null,
          renewsAt: row?.renews_at ?? null,
          cancelAtPeriodEnd: row?.cancel_at_period_end === 1,
        },
        usage,
        plans: await offeredPlans(db, row?.plan_key ?? DEFAULT_PLAN),
        purchasable: await buyable(db, billing, row),
        pending: pending ? { plan: pending.plan_key, createdAt: pending.created_at } : null,
        payments: payments.map((p) => ({
          id: p.id,
          status: p.status,
          amountMinor: p.amount_minor,
          currency: p.currency,
          createdAt: p.created_at,
          refundNote: p.refund_note,
        })),
      };
    });
    return c.json(routes.schoolBilling.response.parse(body));
  })

  .post(
    routes.startCheckout.path,
    validate('param', SchoolParams),
    validate('json', CheckoutBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { plan, interval } = c.req.valid('json');
      const user = c.var.user;
      const url = await inSchool(c, schoolId, 'billing.manage', async (db) => {
        const billing = billingOf(c);
        const row = await planRow(db, schoolId);
        if ((row?.plan_key ?? DEFAULT_PLAN) === plan) {
          throw new ApiError(409, 'already_on_plan', 'The school is already on this plan.');
        }
        if (row?.source === 'dodo' && row.subscription_id) {
          throw new ApiError(409, 'subscription_exists', 'The school already has a subscription.');
        }
        const products = await productsFor(db, billing, true);
        const product = products.find((p) => p.plan === plan && p.interval === interval);
        if (!product) {
          throw new ApiError(400, 'plan_not_for_sale', 'This plan cannot be bought online.');
        }
        const back = `${c.var.config.appUrl}/app/settings/billing`;
        const session = await createCheckout(billing, {
          product,
          schoolId,
          userId: user.id,
          email: user.email,
          name: user.displayName,
          returnUrl: `${back}?checkout=done`,
          cancelUrl: back,
        });
        const q = db.query;
        await db.batch([
          q.insertInto('billing_checkouts').values({
            id: session.sessionId,
            school_id: schoolId,
            user_id: user.id,
            plan_key: plan,
            billing_interval: interval,
          }),
          q.insertInto('audit_log').values({
            school_id: schoolId,
            actor_id: user.id,
            action: 'billing.checkout',
            meta: JSON.stringify({ plan, interval }),
            request_id: c.var.requestId,
          }),
        ]);
        return session.url;
      });
      return c.json(routes.startCheckout.response.parse({ url }));
    },
  )

  .post(routes.dodoWebhook.path, async (c) => {
    const billing = billingOf(c);
    const body = await c.req.text();
    const delivery = await verifyWebhook(billing.webhookKey, c.req.raw.headers, body);
    const outcome = await applyEvent(c.env, billing, delivery, body);
    log('info', 'billing_event', { outcome });
    return c.json(routes.dodoWebhook.response.parse({ received: true }));
  });
