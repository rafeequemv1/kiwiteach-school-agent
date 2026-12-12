import { routes, SchoolParams, SubscriptionChangeBody } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { changePlan, setCancelAtPeriodEnd } from '../billing/dodo-subscription';
import { productsFor } from '../billing/tiers';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Settings > Plan & billing: cancel, resume or change a school's Dodo
 * subscription (owners and admins, billing.manage). Dodo is asked first; a
 * cancel or resume is mirrored at once (the school's renewal line), a plan
 * change waits for Dodo's signed webhook, as a purchase does.
 */

export const billingManageRoutes = new Hono<AppEnv>().post(
  routes.changeSubscription.path,
  validate('param', SchoolParams),
  validate('json', SubscriptionChangeBody),
  async (c) => {
    const { schoolId } = c.req.valid('param');
    const change = c.req.valid('json');
    const billing = c.var.config.billing;
    const pending = await inSchool(c, schoolId, 'billing.manage', async (db) => {
      if (!billing) throw new ApiError(503, 'billing_off', 'Online payment is not available.');
      const row = await db.query
        .selectFrom('school_plans')
        .select(['plan_key', 'source', 'subscription_id', 'billing_interval'])
        .where('school_id', '=', schoolId)
        .executeTakeFirst();
      const subscriptionId = row?.source === 'dodo' ? row.subscription_id : null;
      if (!row || !subscriptionId) {
        throw new ApiError(409, 'no_subscription', 'This school has no subscription to change.');
      }
      const audit = (meta: Record<string, unknown>) =>
        db.query.insertInto('audit_log').values({
          school_id: schoolId,
          actor_id: c.var.user.id,
          action: 'billing.subscription',
          meta: JSON.stringify(meta),
          request_id: c.var.requestId,
        });
      if (change.action === 'change') {
        if (change.plan === row.plan_key && change.interval === row.billing_interval) {
          throw new ApiError(409, 'already_on_plan', 'The school is already on this plan.');
        }
        const product = (await productsFor(db, billing, true)).find(
          (p) => p.plan === change.plan && p.interval === change.interval,
        );
        if (!product) {
          throw new ApiError(400, 'plan_not_for_sale', 'This plan cannot be bought online.');
        }
        await changePlan(billing, subscriptionId, product.productId);
        await audit({ action: 'change', plan: change.plan, interval: change.interval }).execute();
        return true;
      }
      const cancel = change.action === 'cancel';
      await setCancelAtPeriodEnd(billing, subscriptionId, cancel);
      await db.batch([
        db.query
          .updateTable('school_plans')
          .set({ cancel_at_period_end: cancel ? 1 : 0 })
          .where('school_id', '=', schoolId),
        audit({ action: change.action }),
      ]);
      return false;
    });
    return c.json(routes.changeSubscription.response.parse({ ok: true, pending }));
  },
);
