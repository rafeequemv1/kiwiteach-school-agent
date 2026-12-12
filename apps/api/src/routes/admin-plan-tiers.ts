import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  CreatePlanTierBody,
  DEFAULT_PLAN,
  PlanTierBody,
  PlanTierParams,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type * as z from 'zod';
import { forgetTiers, loadTiers, tierPlan } from '../billing/tiers';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Admin > Subscriptions: create, edit, retire and delete subscription tiers
 * (plan_tiers). A tier a school is on, or that a subscription was bought for,
 * can only be retired (hidden from Plan & billing; renewals still work). The
 * free default tier cannot be deleted or retired. Banks per tier are set with
 * the plan-banks routes (admin-billing.ts).
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;

function columns(body: z.infer<typeof PlanTierBody>) {
  const custom = body.pricing === 'custom';
  return {
    title: body.title,
    description: body.description,
    pricing: body.pricing,
    monthly_paise: custom ? null : body.pricing === 'free' ? 0 : body.monthlyPaise,
    yearly_paise: custom ? null : body.pricing === 'free' ? 0 : body.yearlyPaise,
    highlight: body.highlight ? 1 : 0,
    badge: body.badge,
    button_text: body.buttonText,
    features: JSON.stringify(body.features),
    ai_monthly_micros: body.aiMonthlyMicros,
    staff_seats: body.staffSeats,
    student_seats: body.studentSeats,
    flags: JSON.stringify(body.flags),
    product_monthly: body.productMonthly || null,
    product_yearly: body.productYearly || null,
    active: body.active ? 1 : 0,
    sort_order: body.sortOrder,
    updated_at: now(),
  };
}

function checkPrices(body: z.infer<typeof PlanTierBody>) {
  if (body.pricing === 'fixed' && (body.monthlyPaise === null || body.yearlyPaise === null)) {
    throw new ApiError(400, 'tier_price_missing', 'A fixed-price tier needs both prices.');
  }
}

async function requireTier(db: TenantDb, key: string) {
  const row = await db.query
    .selectFrom('plan_tiers')
    .select('key')
    .where('key', '=', key)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'tier_not_found', 'No such subscription tier.');
}

export const adminPlanTierRoutes = new Hono<AppEnv>()
  .get(routes.adminPlanTiers.path, async (c) => {
    const tiers = await asPlatform(c, OPERATOR, async (db) => {
      forgetTiers();
      const [rows, banks, schools] = await Promise.all([
        loadTiers(db),
        db.query.selectFrom('plan_question_banks').select(['plan_key', 'kb_id']).execute(),
        db.query
          .selectFrom('school_plans')
          .select(({ fn }) => ['plan_key', fn.countAll<number>().as('n')])
          .groupBy('plan_key')
          .execute(),
      ]);
      const onTier = new Map(schools.map((s) => [s.plan_key, Number(s.n)]));
      return rows.map((r) => ({
        ...tierPlan(r),
        active: r.active === 1,
        sortOrder: r.sort_order,
        productMonthly: r.product_monthly,
        productYearly: r.product_yearly,
        kbIds: banks.filter((b) => b.plan_key === r.key).map((b) => b.kb_id),
        schools: onTier.get(r.key) ?? 0,
      }));
    });
    return c.json(routes.adminPlanTiers.response.parse({ tiers }));
  })

  .post(routes.createPlanTier.path, validate('json', CreatePlanTierBody), async (c) => {
    const { key, ...body } = c.req.valid('json');
    checkPrices(body);
    await asPlatform(c, OPERATOR, async (db) => {
      try {
        await db.query
          .insertInto('plan_tiers')
          .values({ key, ...columns(body) })
          .execute();
      } catch (err) {
        if (constraintOf(err)?.kind === 'unique') {
          throw new ApiError(409, 'tier_key_taken', 'A tier with this key already exists.');
        }
        throw err;
      }
      await platformAudit(c, db, 'platform.tier_create', key);
    });
    forgetTiers();
    return c.json(routes.createPlanTier.response.parse(ok));
  })

  .patch(
    routes.updatePlanTier.path,
    validate('param', PlanTierParams),
    validate('json', PlanTierBody),
    async (c) => {
      const { key } = c.req.valid('param');
      const body = c.req.valid('json');
      checkPrices(body);
      if (key === DEFAULT_PLAN && !body.active) {
        throw new ApiError(409, 'tier_is_default', 'The free default tier cannot be retired.');
      }
      await asPlatform(c, OPERATOR, async (db) => {
        await requireTier(db, key);
        await db.query
          .updateTable('plan_tiers')
          .set(columns(body))
          .where('key', '=', key)
          .execute();
        await platformAudit(c, db, 'platform.tier_update', key, { active: body.active });
      });
      forgetTiers();
      return c.json(routes.updatePlanTier.response.parse(ok));
    },
  )

  .delete(routes.deletePlanTier.path, validate('param', PlanTierParams), async (c) => {
    const { key } = c.req.valid('param');
    if (key === DEFAULT_PLAN) {
      throw new ApiError(409, 'tier_is_default', 'The free default tier cannot be deleted.');
    }
    await asPlatform(c, OPERATOR, async (db) => {
      await requireTier(db, key);
      const [school, sub] = await Promise.all([
        db.query
          .selectFrom('school_plans')
          .select('school_id')
          .where('plan_key', '=', key)
          .limit(1)
          .executeTakeFirst(),
        db.query
          .selectFrom('subscriptions')
          .select('id')
          .where('plan_key', '=', key)
          .limit(1)
          .executeTakeFirst(),
      ]);
      if (school || sub) {
        throw new ApiError(409, 'tier_in_use', 'Schools use this tier. Retire it instead.');
      }
      await db.batch([
        db.query.deleteFrom('plan_question_banks').where('plan_key', '=', key),
        db.query.deleteFrom('plan_tiers').where('key', '=', key),
      ]);
      await platformAudit(c, db, 'platform.tier_delete', key);
    });
    forgetTiers();
    return c.json(routes.deletePlanTier.response.parse(ok));
  });
