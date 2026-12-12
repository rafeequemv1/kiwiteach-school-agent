import type { TenantDb } from '@kiwiteach/db';
import {
  AddBusinessOwnerBody,
  BusinessOwnerParams,
  BusinessParams,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Admin > Business, owners: operators name the people who run a business.
 * An owner then manages its schools from Settings, Business
 * (routes/business-owner.ts). Only operators write business_owners.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;

async function requireBusiness(db: TenantDb, businessId: string) {
  const row = await db.query
    .selectFrom('businesses')
    .select('id')
    .where('id', '=', businessId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'business_not_found', 'That business no longer exists.');
}

export const adminBusinessOwnerRoutes = new Hono<AppEnv>()
  .get(routes.adminBusinessOwners.path, validate('param', BusinessParams), async (c) => {
    const { businessId } = c.req.valid('param');
    const owners = await asPlatform(c, OPERATOR, async (db) => {
      await requireBusiness(db, businessId);
      const rows = await db.query
        .selectFrom('business_owners as o')
        .innerJoin('users as u', 'u.id', 'o.user_id')
        .select(['o.user_id', 'u.email', 'u.display_name'])
        .where('o.business_id', '=', businessId)
        .orderBy('o.created_at')
        .limit(100)
        .execute();
      return rows.map((r) => ({ userId: r.user_id, email: r.email, name: r.display_name }));
    });
    return c.json(routes.adminBusinessOwners.response.parse({ owners }));
  })

  .post(
    routes.addAdminBusinessOwner.path,
    validate('param', BusinessParams),
    validate('json', AddBusinessOwnerBody),
    async (c) => {
      const { businessId } = c.req.valid('param');
      const { email } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireBusiness(db, businessId);
        const user = await db.query
          .selectFrom('users')
          .select('id')
          .where('email', '=', email)
          .executeTakeFirst();
        if (!user) {
          throw new ApiError(404, 'user_not_found', 'Nobody has signed up with that email yet.');
        }
        await db.query
          .insertInto('business_owners')
          .values({ business_id: businessId, user_id: user.id, created_by: c.var.user.id })
          .onConflict((oc) => oc.columns(['business_id', 'user_id']).doNothing())
          .execute();
        await platformAudit(c, db, 'platform.business_owner_add', businessId, { userId: user.id });
      });
      return c.json(routes.addAdminBusinessOwner.response.parse(ok));
    },
  )

  .delete(
    routes.removeAdminBusinessOwner.path,
    validate('param', BusinessOwnerParams),
    async (c) => {
      const { businessId, userId } = c.req.valid('param');
      await asPlatform(c, OPERATOR, async (db) => {
        await db.query
          .deleteFrom('business_owners')
          .where('business_id', '=', businessId)
          .where('user_id', '=', userId)
          .execute();
        await platformAudit(c, db, 'platform.business_owner_remove', businessId, { userId });
      });
      return c.json(routes.removeAdminBusinessOwner.response.parse(ok));
    },
  );
