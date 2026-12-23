import { AccountTypeBody, effectivePermissions, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { saveAccountType } from '../lib/account-type';
import { asUser, customGrantsOf, platformRolesOf } from '../lib/tenant';
import { validate } from '../lib/validate';

const MAX_SCHOOLS = 100;

/** The signed-in user and their schools. */
export const meRoutes = new Hono<AppEnv>()
  .get(routes.me.path, async (c) => {
    const { user } = c.var;
    const schools = await asUser(c, (db) =>
      db.query
        .selectFrom('memberships as m')
        .innerJoin('schools as s', 's.id', 'm.school_id')
        .select(['s.id', 's.name', 's.slug', 'm.role', 's.brand_color', 's.logo_key'])
        .where('m.user_id', '=', user.id)
        .where('m.status', '=', 'active')
        .orderBy('s.name')
        .orderBy('s.id')
        .limit(MAX_SCHOOLS)
        .execute(),
    );
    const [platformRoles, grants, answers] = await Promise.all([
      platformRolesOf(c),
      customGrantsOf(c, user.id),
      asUser(c, (db) =>
        db.query
          .selectFrom('user_onboarding')
          .select('user_id')
          .where('user_id', '=', user.id)
          .where('skipped', '=', 0)
          .executeTakeFirst(),
      ),
    ]);
    const summaries = schools.map(({ brand_color, logo_key, ...s }) => ({
      ...s,
      // The same rule as the API's checks, so the app shows what the person can open.
      permissions: effectivePermissions(s.role, grants),
      brandColor: brand_color,
      logoVersion: logo_key?.split('/').at(-1) ?? null,
    }));
    // Demo accounts are not asked.
    const onboarded = Boolean(answers) || Boolean(user.demoExpiresAt);
    return c.json(routes.me.response.parse({ user, schools: summaries, platformRoles, onboarded }));
  })
  /**
   * Student or teacher, as the sign-up page asks (lib/account-type.ts).
   */
  .patch(routes.setAccountType.path, validate('json', AccountTypeBody), async (c) => {
    const { accountType } = c.req.valid('json');
    const userId = c.var.user.id;
    await asUser(c, (db) => saveAccountType(db, userId, accountType));
    return c.json(routes.setAccountType.response.parse({ ok: true }));
  });
