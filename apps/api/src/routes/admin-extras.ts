import { budgetMonth } from '@kiwiteach/db';
import { routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { asPlatform } from '../lib/tenant';

/** Operator pages: platform totals. */

const OPERATOR = ['operator'] as const;
const WEEK = 7 * 86400;

export const adminExtraRoutes = new Hono<AppEnv>().get(routes.adminOverview.path, async (c) => {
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
});
