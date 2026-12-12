import { AccountTypeBody, effectivePermissions, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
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
    const [platformRoles, grants] = await Promise.all([
      platformRolesOf(c),
      customGrantsOf(c, user.id),
    ]);
    const summaries = schools.map(({ brand_color, logo_key, ...s }) => ({
      ...s,
      // The same rule as the API's checks, so the app shows what the person can open.
      permissions: effectivePermissions(s.role, grants),
      brandColor: brand_color,
      logoVersion: logo_key?.split('/').at(-1) ?? null,
    }));
    return c.json(routes.me.response.parse({ user, schools: summaries, platformRoles }));
  })
  /**
   * Student or teacher; people can change it later, except that a student of
   * a school cannot make their account a teacher's (staff codes and teacher
   * tools are for teacher accounts).
   */
  .patch(routes.setAccountType.path, validate('json', AccountTypeBody), async (c) => {
    const { accountType } = c.req.valid('json');
    const userId = c.var.user.id;
    await asUser(c, async (db) => {
      if (accountType === 'teacher') {
        const student = await db.query
          .selectFrom('memberships')
          .select('school_id')
          .where('user_id', '=', userId)
          .where('role', '=', 'student')
          .executeTakeFirst();
        if (student) {
          throw new ApiError(
            409,
            'student_member',
            'You are a student of a school, so this account cannot become a teacher account.',
          );
        }
      }
      await db.query
        .updateTable('users')
        .set({ account_type: accountType, updated_at: Math.floor(Date.now() / 1000) })
        .where('id', '=', userId)
        .execute();
    });
    return c.json(routes.setAccountType.response.parse({ ok: true }));
  });
