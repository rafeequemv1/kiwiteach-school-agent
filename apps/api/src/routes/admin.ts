import { budgetMonth, type TenantDb } from '@kiwiteach/db';
import {
  AdminSchoolParams,
  AdminSchoolsQuery,
  AdminUserParams,
  AdminUsersQuery,
  BudgetBody,
  GrantsBody,
  routes,
  UserRolesBody,
} from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { inChunks } from '../lib/chunks';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * The platform admin pages, for KiwiTeach operators: every school with its
 * AI allowance and the question banks granted to it, and staff roles.
 */

const OPERATOR = ['operator'] as const;
const PAGE = 100;
const ok = { ok: true } as const;

/** Drops LIKE wildcards typed into a search. */
function likeEscaped(text: string) {
  return text.replace(/[\\%_]/g, '');
}

async function requireSchool(db: TenantDb, schoolId: string) {
  const row = await db.query
    .selectFrom('schools')
    .select('id')
    .where('id', '=', schoolId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'school_not_found', 'School not found.');
}

function note(c: Context<AppEnv>, db: TenantDb, schoolId: string, action: string, meta: object) {
  return db.query
    .insertInto('audit_log')
    .values({
      school_id: schoolId,
      actor_id: c.var.user.id,
      action,
      meta: JSON.stringify(meta),
      request_id: c.var.requestId,
    })
    .execute();
}

export const adminRoutes = new Hono<AppEnv>()
  .get(routes.adminSchools.path, validate('query', AdminSchoolsQuery), async (c) => {
    const { q } = c.req.valid('query');
    const month = budgetMonth();
    const schools = await asPlatform(c, OPERATOR, async (db) => {
      let query = db.query
        .selectFrom('schools')
        .select(['id', 'name', 'slug', 'created_at'])
        .orderBy('created_at', 'desc')
        .orderBy('id')
        .limit(PAGE);
      if (q) {
        const pattern = `%${likeEscaped(q.toLowerCase())}%`;
        query = query.where((eb) =>
          eb.or([eb(eb.fn('lower', ['name']), 'like', pattern), eb('slug', 'like', pattern)]),
        );
      }
      const rows = await query.execute();
      const ids = rows.map((r) => r.id);
      if (!ids.length) return [];
      const [members, budgets, spend, grants, plans] = await Promise.all([
        inChunks(ids, (part) =>
          db.query
            .selectFrom('memberships')
            .select(({ fn }) => ['school_id', fn.countAll<number>().as('n')])
            .where('school_id', 'in', part)
            .groupBy('school_id')
            .execute(),
        ),
        inChunks(ids, (part) =>
          db.query
            .selectFrom('ai_budgets')
            .select(['school_id', 'monthly_limit_micros'])
            .where('school_id', 'in', part)
            .execute(),
        ),
        inChunks(ids, (part) =>
          db.query
            .selectFrom('ai_spend')
            .select(['school_id', 'spent_micros'])
            .where('school_id', 'in', part)
            .where('month', '=', month)
            .execute(),
        ),
        inChunks(ids, (part) =>
          db.query
            .selectFrom('question_bank_grants')
            .select(['school_id', 'kb_id'])
            .where('school_id', 'in', part)
            .execute(),
        ),
        inChunks(ids, (part) =>
          db.query
            .selectFrom('school_plans')
            .select(['school_id', 'plan_key'])
            .where('school_id', 'in', part)
            .execute(),
        ),
      ]);
      const plan = new Map(plans.map((p) => [p.school_id, p.plan_key]));
      const count = new Map(members.map((m) => [m.school_id, Number(m.n)]));
      const limit = new Map(budgets.map((b) => [b.school_id, b.monthly_limit_micros]));
      const spent = new Map(spend.map((s) => [s.school_id, s.spent_micros]));
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        createdAt: r.created_at,
        members: count.get(r.id) ?? 0,
        limitMicros: limit.get(r.id) ?? 0,
        spentMicros: spent.get(r.id) ?? 0,
        grants: grants.filter((g) => g.school_id === r.id).map((g) => g.kb_id),
        plan: plan.get(r.id),
      }));
    });
    return c.json(routes.adminSchools.response.parse({ schools }));
  })

  .patch(
    routes.setSchoolBudget.path,
    validate('param', AdminSchoolParams),
    validate('json', BudgetBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { limitMicros } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await requireSchool(db, schoolId);
        await db.query
          .insertInto('ai_budgets')
          .values({ school_id: schoolId, monthly_limit_micros: limitMicros, updated_at: now() })
          .onConflict((oc) =>
            oc
              .column('school_id')
              .doUpdateSet({ monthly_limit_micros: limitMicros, updated_at: now() }),
          )
          .execute();
        await note(c, db, schoolId, 'platform.ai_budget', { limitMicros });
      });
      return c.json(routes.setSchoolBudget.response.parse(ok));
    },
  )

  /** Replaces the school's whole set of granted collections. */
  .patch(
    routes.setSchoolGrants.path,
    validate('param', AdminSchoolParams),
    validate('json', GrantsBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const kbIds = [...new Set(c.req.valid('json').kbIds)];
      await asPlatform(c, OPERATOR, async (db) => {
        await requireSchool(db, schoolId);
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
          q.deleteFrom('question_bank_grants').where('school_id', '=', schoolId),
          ...kbIds.map((kb_id) =>
            q.insertInto('question_bank_grants').values({ school_id: schoolId, kb_id }),
          ),
          q.insertInto('audit_log').values({
            school_id: schoolId,
            actor_id: c.var.user.id,
            action: 'platform.grants',
            meta: JSON.stringify({ kbIds }),
            request_id: c.var.requestId,
          }),
        ]);
      });
      return c.json(routes.setSchoolGrants.response.parse(ok));
    },
  )

  .get(routes.adminCollections.path, async (c) => {
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('knowledge_bases')
        .select(['id', 'name', 'is_catalog'])
        .orderBy('name')
        .limit(500)
        .execute(),
    );
    const collections = rows.map((r) => ({ id: r.id, name: r.name, catalog: r.is_catalog === 1 }));
    return c.json(routes.adminCollections.response.parse({ collections }));
  })

  .get(routes.adminUsers.path, validate('query', AdminUsersQuery), async (c) => {
    const { q } = c.req.valid('query');
    const users = await asPlatform(c, OPERATOR, async (db) => {
      const term = likeEscaped(q.toLowerCase());
      const rows = await db.query
        .selectFrom('users')
        .select(['id', 'email', 'display_name'])
        .where((eb) =>
          eb.or([
            eb('email', 'like', `${term}%`),
            eb(eb.fn('lower', ['display_name']), 'like', `%${term}%`),
          ]),
        )
        .orderBy('email')
        .limit(50)
        .execute();
      const ids = rows.map((r) => r.id);
      const roles = ids.length
        ? await db.query
            .selectFrom('platform_roles')
            .select(['user_id', 'role'])
            .where('user_id', 'in', ids)
            .execute()
        : [];
      return rows.map((r) => ({
        id: r.id,
        email: r.email,
        displayName: r.display_name,
        roles: roles.filter((x) => x.user_id === r.id).map((x) => x.role),
      }));
    });
    return c.json(routes.adminUsers.response.parse({ users }));
  })

  .patch(
    routes.setUserRoles.path,
    validate('param', AdminUserParams),
    validate('json', UserRolesBody),
    async (c) => {
      const { userId } = c.req.valid('param');
      const roles = [...new Set(c.req.valid('json').roles)];
      await asPlatform(c, OPERATOR, async (db) => {
        const user = await db.query
          .selectFrom('users')
          .select('id')
          .where('id', '=', userId)
          .executeTakeFirst();
        if (!user) throw new ApiError(404, 'user_not_found', 'No such user.');
        const q = db.query;
        const had = (
          await q
            .selectFrom('platform_roles')
            .select('role')
            .where('user_id', '=', userId)
            .execute()
        ).map((r) => r.role);
        const dropsOperator = had.includes('operator') && !roles.includes('operator');
        // The operator role goes only while another operator remains: checked
        // first, and again inside the delete so two operators cannot remove
        // each other at the same moment. Anyone may drop their own otherwise.
        const lastOperator = () =>
          new ApiError(409, 'last_operator', 'KiwiTeach needs at least one operator.');
        if (dropsOperator) {
          const others = await q
            .selectFrom('platform_roles')
            .select('user_id')
            .where('role', '=', 'operator')
            .where('user_id', '!=', userId)
            .limit(1)
            .executeTakeFirst();
          if (!others) throw lastOperator();
        }
        const guarded = q
          .deleteFrom('platform_roles')
          .where('user_id', '=', userId)
          .where('role', '=', 'operator')
          .where((eb) =>
            eb(
              eb
                .selectFrom('platform_roles as others')
                .select(eb.fn.countAll<number>().as('n'))
                .where('others.role', '=', 'operator')
                .where('others.user_id', '!=', userId),
              '>',
              0,
            ),
          )
          .returning('user_id');
        const results = await db.batch([
          ...(dropsOperator ? [guarded] : []),
          q
            .deleteFrom('platform_roles')
            .where('user_id', '=', userId)
            .where('role', 'not in', [...roles, 'operator']),
          ...roles.map((role) =>
            q
              .insertInto('platform_roles')
              .values({ user_id: userId, role })
              .onConflict((oc) => oc.doNothing()),
          ),
        ]);
        if (dropsOperator && results[0]?.length === 0) throw lastOperator();
        const added = roles.filter((r) => !had.includes(r));
        const removed = had.filter((r) => !roles.includes(r));
        if (added.length || removed.length) {
          await platformAudit(c, db, 'platform.roles', userId, { added, removed });
        }
      });
      return c.json(routes.setUserRoles.response.parse(ok));
    },
  );
