import { routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ensureProfile } from '../lib/profile';
import { asUser } from '../lib/tenant';

const MAX_SCHOOLS = 100;

/** The signed-in user and their schools. The first call creates the profile. */
export const meRoutes = new Hono<AppEnv>().get(routes.me.path, async (c) => {
  const { user } = c.var;
  const body = await asUser(c, async (tx) => {
    const profile = await ensureProfile(tx, user);
    const schools = await tx
      .selectFrom('app.memberships as m')
      .innerJoin('app.schools as s', 's.id', 'm.school_id')
      .select(['s.id', 's.name', 's.slug', 'm.role'])
      .where('m.user_id', '=', user.id)
      .where('m.status', '=', 'active')
      .orderBy('s.name')
      .orderBy('s.id')
      .limit(MAX_SCHOOLS)
      .execute();
    return { user: { id: user.id, ...profile }, schools };
  });
  return c.json(routes.me.response.parse(body));
});
