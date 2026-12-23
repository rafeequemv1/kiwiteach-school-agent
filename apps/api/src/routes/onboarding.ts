import type { TenantDb } from '@kiwiteach/db';
import { OnboardingBody, type OnboardingReport, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { now } from '../exams/exam-info';
import { saveAccountType } from '../lib/account-type';
import { asPlatform, asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/** The questions asked after signing up, and their answers for operators (Admin > Onboarding). */

const LATEST = 200;
const list = <T>(json: string) => JSON.parse(json) as T[];

async function report(db: TenantDb): Promise<OnboardingReport> {
  const [groups, users, rows] = await Promise.all([
    db.query
      .selectFrom('user_onboarding as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .select(({ fn }) => [
        'u.account_type as type',
        'o.skipped as skipped',
        'o.exams as exams',
        'o.target_year as year',
        'o.classes as classes',
        'o.subjects as subjects',
        fn.countAll<number>().as('n'),
      ])
      .groupBy([
        'u.account_type',
        'o.skipped',
        'o.exams',
        'o.target_year',
        'o.classes',
        'o.subjects',
      ])
      .execute(),
    db.query
      .selectFrom('users')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('demo_expires_at', 'is', null)
      .executeTakeFirstOrThrow(),
    db.query
      .selectFrom('user_onboarding as o')
      .innerJoin('users as u', 'u.id', 'o.user_id')
      .select([
        'o.user_id',
        'u.email',
        'u.display_name',
        'u.account_type',
        'o.exams',
        'o.target_year',
        'o.classes',
        'o.subjects',
        'o.skipped',
        'o.updated_at',
      ])
      .orderBy('o.updated_at', 'desc')
      .orderBy('o.user_id')
      .limit(LATEST)
      .execute(),
  ]);
  const counts = {
    exams: new Map<string, number>(),
    years: new Map<string, number>(),
    classes: new Map<string, number>(),
    subjects: new Map<string, number>(),
  };
  const add = (map: Map<string, number>, id: string, n: number) =>
    map.set(id, (map.get(id) ?? 0) + n);
  const total = { answered: 0, skipped: 0, student: 0, teacher: 0 };
  for (const g of groups) {
    const n = Number(g.n);
    if (g.skipped) {
      total.skipped += n;
      continue;
    }
    total.answered += n;
    if (g.type) total[g.type] += n;
    for (const id of list<string>(g.exams)) add(counts.exams, id, n);
    for (const id of list<string>(g.classes)) add(counts.classes, id, n);
    for (const id of list<string>(g.subjects)) add(counts.subjects, id, n);
    if (g.type === 'student') add(counts.years, g.year === null ? 'none' : String(g.year), n);
  }
  const out = (map: Map<string, number>) => [...map].map(([id, count]) => ({ id, count }));
  return {
    answered: total.answered,
    skipped: total.skipped,
    waiting: Math.max(0, Number(users.n) - total.answered - total.skipped),
    students: total.student,
    teachers: total.teacher,
    exams: out(counts.exams),
    years: out(counts.years).sort((a, b) => a.id.localeCompare(b.id)),
    classes: out(counts.classes),
    subjects: out(counts.subjects),
    latest: rows.map((r) => ({
      userId: r.user_id,
      email: r.email,
      displayName: r.display_name,
      accountType: r.account_type,
      exams: list(r.exams),
      targetYear: r.target_year,
      classes: list(r.classes),
      subjects: list(r.subjects),
      skipped: r.skipped === 1,
      answeredAt: r.updated_at,
    })),
  };
}

export const onboardingApiRoutes = new Hono<AppEnv>()
  .post(routes.saveOnboarding.path, validate('json', OnboardingBody), async (c) => {
    const b = c.req.valid('json');
    const userId = c.var.user.id;
    const student = b.accountType === 'student' && !b.skipped;
    const teacher = b.accountType === 'teacher' && !b.skipped;
    // Only the answers that belong to the kind of account they chose.
    const row = {
      exams: JSON.stringify(student ? [...new Set(b.exams)] : []),
      target_year: student ? b.targetYear : null,
      classes: JSON.stringify(teacher ? [...new Set(b.classes)] : []),
      subjects: JSON.stringify(teacher ? [...new Set(b.subjects)] : []),
      skipped: b.skipped ? 1 : 0,
      updated_at: now(),
    };
    await asUser(c, async (db) => {
      await saveAccountType(db, userId, b.accountType);
      await db.query
        .insertInto('user_onboarding')
        .values({ user_id: userId, ...row })
        .onConflict((oc) => oc.column('user_id').doUpdateSet(row))
        .execute();
    });
    return c.json(routes.saveOnboarding.response.parse({ ok: true }));
  })

  .get(routes.onboardingReport.path, async (c) => {
    const body = await asPlatform(c, ['operator'], report);
    return c.json(routes.onboardingReport.response.parse(body));
  });
