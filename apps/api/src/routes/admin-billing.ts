import type { TenantDb } from '@kiwiteach/db';
import {
  AdminBillingQuery,
  AdminSchoolParams,
  PaymentParams,
  PlanBanksBody,
  PlanParams,
  RefundNoteBody,
  routes,
  SetPlanBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { currentPlan, planStatements } from '../billing/apply';
import { loadTiers } from '../billing/tiers';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inChunks } from '../lib/chunks';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Operators' billing pages (decision 0017): recent subscriptions and payments,
 * setting a school's plan by hand (an arranged deal, a refund, a mistake),
 * noting why a payment was refunded, and the banks each plan includes.
 */

const OPERATOR = ['operator'] as const;

async function requireTier(db: TenantDb, key: string) {
  if (!(await loadTiers(db)).some((t) => t.key === key)) {
    throw new ApiError(404, 'tier_not_found', 'No such subscription tier.');
  }
}
const PAGE = 100;
const ok = { ok: true } as const;

export const adminBillingRoutes = new Hono<AppEnv>()
  .get(routes.adminBilling.path, validate('query', AdminBillingQuery), async (c) => {
    const { schoolId } = c.req.valid('query');
    const body = await asPlatform(c, OPERATOR, async (db) => {
      let subs = db.query
        .selectFrom('subscriptions')
        .select(['id', 'school_id', 'plan_key', 'billing_interval', 'status', 'renews_at'])
        .select('updated_at')
        .orderBy('updated_at', 'desc')
        .limit(PAGE);
      let pays = db.query
        .selectFrom('payments')
        .select(['id', 'school_id', 'subscription_id', 'status', 'amount_minor', 'currency'])
        .select(['created_at', 'refund_note'])
        .orderBy('created_at', 'desc')
        .limit(PAGE);
      if (schoolId) {
        subs = subs.where('school_id', '=', schoolId);
        pays = pays.where('school_id', '=', schoolId);
      }
      const [subscriptions, payments] = await Promise.all([subs.execute(), pays.execute()]);
      const ids = [...new Set([...subscriptions, ...payments].map((r) => r.school_id))];
      const schools = await inChunks(ids, (part) =>
        db.query.selectFrom('schools').select(['id', 'name']).where('id', 'in', part).execute(),
      );
      const name = new Map(schools.map((s) => [s.id, s.name]));
      return {
        subscriptions: subscriptions.map((s) => ({
          id: s.id,
          schoolId: s.school_id,
          schoolName: name.get(s.school_id) ?? '',
          plan: s.plan_key,
          interval: s.billing_interval,
          status: s.status,
          renewsAt: s.renews_at,
          updatedAt: s.updated_at,
        })),
        payments: payments.map((p) => ({
          id: p.id,
          schoolId: p.school_id,
          schoolName: name.get(p.school_id) ?? '',
          subscriptionId: p.subscription_id,
          status: p.status,
          amountMinor: p.amount_minor,
          currency: p.currency,
          createdAt: p.created_at,
          refundNote: p.refund_note,
        })),
      };
    });
    return c.json(routes.adminBilling.response.parse(body));
  })

  /** Sets the plan by hand. A live Dodo subscription's next event may change it again. */
  .patch(
    routes.setSchoolPlan.path,
    validate('param', AdminSchoolParams),
    validate('json', SetPlanBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { plan, note } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const school = await db.query
          .selectFrom('schools')
          .select('id')
          .where('id', '=', schoolId)
          .executeTakeFirst();
        if (!school) throw new ApiError(404, 'school_not_found', 'School not found.');
        await requireTier(db, plan);
        const was = await currentPlan(db, schoolId);
        await db.batch([
          ...(await planStatements(db, schoolId, was, { plan, source: 'operator' })),
          db.query.insertInto('audit_log').values({
            school_id: schoolId,
            actor_id: c.var.user.id,
            action: 'platform.plan',
            target: plan,
            meta: JSON.stringify({ from: was?.plan_key ?? null, note }),
            request_id: c.var.requestId,
          }),
        ]);
      });
      return c.json(routes.setSchoolPlan.response.parse(ok));
    },
  )

  .post(
    routes.refundNote.path,
    validate('param', PaymentParams),
    validate('json', RefundNoteBody),
    async (c) => {
      const { paymentId } = c.req.valid('param');
      const { note } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const payment = await db.query
          .selectFrom('payments')
          .select('school_id')
          .where('id', '=', paymentId)
          .executeTakeFirst();
        if (!payment) throw new ApiError(404, 'payment_not_found', 'No such payment.');
        await db.batch([
          db.query
            .updateTable('payments')
            .set({ refund_note: note, refund_noted_by: c.var.user.id })
            .where('id', '=', paymentId),
          db.query.insertInto('audit_log').values({
            school_id: payment.school_id,
            actor_id: c.var.user.id,
            action: 'platform.refund_note',
            target: paymentId,
            meta: JSON.stringify({ note }),
            request_id: c.var.requestId,
          }),
        ]);
      });
      return c.json(routes.refundNote.response.parse(ok));
    },
  )

  .get(routes.planBanks.path, async (c) => {
    const [rows, tiers] = await asPlatform(c, OPERATOR, (db) =>
      Promise.all([
        db.query.selectFrom('plan_question_banks').select(['plan_key', 'kb_id']).execute(),
        loadTiers(db),
      ]),
    );
    const plans = tiers.map(({ key: plan }) => ({
      plan,
      kbIds: rows.filter((r) => r.plan_key === plan).map((r) => r.kb_id),
    }));
    return c.json(routes.planBanks.response.parse({ plans }));
  })

  /** Replaces the banks a plan includes, for every school on it at once. */
  .patch(
    routes.setPlanBanks.path,
    validate('param', PlanParams),
    validate('json', PlanBanksBody),
    async (c) => {
      const { plan } = c.req.valid('param');
      const kbIds = [...new Set(c.req.valid('json').kbIds)];
      await asPlatform(c, OPERATOR, async (db) => {
        await requireTier(db, plan);
        if (kbIds.length) {
          const found = await db.query
            .selectFrom('knowledge_bases')
            .select('id')
            .where('id', 'in', kbIds)
            .execute();
          if (found.length !== kbIds.length) {
            throw new ApiError(400, 'collection_not_found', 'One of those collections is gone.');
          }
        }
        const q = db.query;
        await db.batch([
          q.deleteFrom('plan_question_banks').where('plan_key', '=', plan),
          ...kbIds.map((kb_id) =>
            q.insertInto('plan_question_banks').values({ plan_key: plan, kb_id }),
          ),
        ]);
      });
      return c.json(routes.setPlanBanks.response.parse(ok));
    },
  );
