import type { TenantDb } from '@kiwiteach/db';
import { SIGNUP_DAYS, type UserStatsResponse } from '@kiwiteach/shared';
import { sql } from 'kysely';

const DAY = 86_400;
/** India time: days start at midnight there, all year round. */
const IST = 19_800;

const dayText = (seconds: number) => new Date((seconds + IST) * 1000).toISOString().slice(0, 10);

/** Totals and daily signups for Admin > Users; short-lived demo accounts are not counted. */
export async function userStats(
  db: TenantDb,
  now: number,
): Promise<Omit<UserStatsResponse, 'activeWeek'>> {
  const from = (Math.floor((now + IST) / DAY) - (SIGNUP_DAYS - 1)) * DAY - IST;
  const [types, signups] = await Promise.all([
    db.query
      .selectFrom('users')
      .select(({ fn }) => ['account_type', fn.countAll<number>().as('n')])
      .where('demo_expires_at', 'is', null)
      .groupBy('account_type')
      .execute(),
    db.query
      .selectFrom('users')
      .select(({ fn }) => [
        sql<string>`date(created_at + ${sql.lit(IST)}, 'unixepoch')`.as('day'),
        fn.countAll<number>().as('n'),
      ])
      .where('demo_expires_at', 'is', null)
      .where('created_at', '>=', from)
      .groupBy('day')
      .execute(),
  ]);
  const of = (type: string | null) => Number(types.find((r) => r.account_type === type)?.n ?? 0);
  const byDay = new Map(signups.map((r) => [r.day, Number(r.n)]));
  return {
    total: types.reduce((n, r) => n + Number(r.n), 0),
    teachers: of('teacher'),
    students: of('student'),
    days: Array.from({ length: SIGNUP_DAYS }, (_, i) => {
      const date = dayText(from + i * DAY);
      return { date, count: byDay.get(date) ?? 0 };
    }),
  };
}
