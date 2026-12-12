import { PLANS, routes, SIGNUP_ATTRIBUTION_PAGE, SignupAttributionQuery } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { loadTiers, tierPlan } from '../billing/tiers';
import type { AppEnv } from '../env';
import { asPlatform, asVisitor } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Data for the public site and analytics: the live plan tiers for the pricing
 * page, and (operators only) the Piqo visitor ids new accounts signed up with.
 */

const OPERATOR = ['operator'] as const;
/** Browsers and shared caches may keep the plans briefly; edits show within minutes. */
const PLANS_CACHE = 'public, max-age=300, stale-while-revalidate=3600';

export const siteDataRoutes = new Hono<AppEnv>()
  .get(routes.publicPlans.path, async (c) => {
    // loadTiers keeps the rows per isolate for 30 s, so a busy page costs little D1.
    const tiers = await asVisitor(c, loadTiers);
    const active = tiers.filter((t) => t.active === 1).map(tierPlan);
    c.header('cache-control', PLANS_CACHE);
    return c.json(routes.publicPlans.response.parse({ plans: active.length ? active : PLANS }));
  })

  .get(routes.adminSignupAttribution.path, validate('query', SignupAttributionQuery), async (c) => {
    const { offset } = c.req.valid('query');
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('users')
        .select(['id', 'email', 'created_at', 'piqo_visitor_id'])
        .where('piqo_visitor_id', 'is not', null)
        .orderBy('created_at', 'desc')
        .orderBy('id')
        .limit(SIGNUP_ATTRIBUTION_PAGE + 1)
        .offset(offset)
        .execute(),
    );
    const page = rows.slice(0, SIGNUP_ATTRIBUTION_PAGE);
    c.header('cache-control', 'no-store');
    return c.json(
      routes.adminSignupAttribution.response.parse({
        signups: page.map((r) => ({
          userId: r.id,
          email: r.email,
          createdAt: r.created_at,
          piqoVisitorId: r.piqo_visitor_id ?? '',
        })),
        nextOffset: rows.length > SIGNUP_ATTRIBUTION_PAGE ? offset + page.length : null,
      }),
    );
  });
