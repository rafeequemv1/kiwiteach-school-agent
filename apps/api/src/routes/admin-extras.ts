import { budgetMonth } from '@kiwiteach/db';
import { AdminMockTestBody, AdminMockTestParams, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** Operator pages: platform totals, and publishing the public mock tests. */

const OPERATOR = ['operator'] as const;
const WEEK = 7 * 86400;

export const adminExtraRoutes = new Hono<AppEnv>()
  .get(routes.adminOverview.path, async (c) => {
    const month = budgetMonth();
    const weekAgo = Math.floor(Date.now() / 1000) - WEEK;
    const weekAgoIso = new Date(weekAgo * 1000).toISOString();
    const body = await asPlatform(c, OPERATOR, async (db) => {
      const q = db.query;
      const [users, schools, attempts, spend] = await Promise.all([
        q
          .selectFrom('users')
          .select(({ fn, eb }) => [
            fn.countAll<number>().as('all'),
            fn
              .sum<number>(eb.case().when('account_type', '=', 'teacher').then(1).else(0).end())
              .as('teachers'),
            fn
              .sum<number>(eb.case().when('account_type', '=', 'student').then(1).else(0).end())
              .as('students'),
            fn
              .sum<number>(eb.case().when('created_at', '>=', weekAgo).then(1).else(0).end())
              .as('fresh'),
          ])
          .executeTakeFirstOrThrow(),
        q
          .selectFrom('schools')
          .select(({ fn }) => fn.countAll<number>().as('n'))
          .executeTakeFirstOrThrow(),
        q
          .selectFrom('b2c_mock_test_reports')
          .select(({ fn }) => fn.countAll<number>().as('n'))
          .where('submitted_at', '>=', weekAgoIso)
          .executeTakeFirstOrThrow(),
        q
          .selectFrom('ai_spend')
          .select(({ fn }) => fn.sum<number>('spent_micros').as('n'))
          .where('month', '=', month)
          .executeTakeFirstOrThrow(),
      ]);
      return {
        users: Number(users.all),
        teachers: Number(users.teachers ?? 0),
        students: Number(users.students ?? 0),
        schools: Number(schools.n),
        newUsers7d: Number(users.fresh ?? 0),
        mockAttempts7d: Number(attempts.n),
        aiSpentMicros: Number(spend.n ?? 0),
        month,
      };
    });
    return c.json(routes.adminOverview.response.parse(body));
  })

  .get(routes.adminMockTests.path, async (c) => {
    const tests = await asPlatform(c, OPERATOR, async (db) => {
      const [rows, groups, counts] = await Promise.all([
        db.query
          .selectFrom('b2c_mock_tests')
          .select(['id', 'title', 'database_id', 'question_count', 'is_published', 'access_tier'])
          .orderBy('database_id')
          .orderBy('sort_order')
          .limit(500)
          .execute(),
        db.query.selectFrom('b2c_mock_databases').select(['id', 'name']).execute(),
        db.query
          .selectFrom('b2c_mock_test_reports')
          .select(({ fn }) => ['mock_test_id', fn.countAll<number>().as('n')])
          .groupBy('mock_test_id')
          .execute(),
      ]);
      const groupName = new Map(groups.map((g) => [g.id, g.name]));
      const attempts = new Map(counts.map((r) => [r.mock_test_id, Number(r.n)]));
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        group: groupName.get(r.database_id) ?? '',
        questionCount: r.question_count,
        published: r.is_published === 1,
        free: r.access_tier === 'free',
        attempts: attempts.get(r.id) ?? 0,
      }));
    });
    return c.json(routes.adminMockTests.response.parse({ tests }));
  })

  .patch(
    routes.setAdminMockTest.path,
    validate('param', AdminMockTestParams),
    validate('json', AdminMockTestBody),
    async (c) => {
      const { testId } = c.req.valid('param');
      const { published, free } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const result = await db.query
          .updateTable('b2c_mock_tests')
          .set({
            ...(published === undefined ? {} : { is_published: published ? 1 : 0 }),
            ...(free === undefined ? {} : { access_tier: free ? 'free' : 'premium' }),
            updated_at: new Date().toISOString(),
          })
          .where('id', '=', testId)
          .executeTakeFirst();
        if (Number(result.numUpdatedRows) === 0) {
          throw new ApiError(404, 'test_not_found', 'No such mock test.');
        }
      });
      return c.json(routes.setAdminMockTest.response.parse({ ok: true }));
    },
  );
