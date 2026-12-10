import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb, type Db } from '../src/client';
import { withTenant } from '../src/tenant';
import { asAdmin, type Seed, seedSchools } from './helpers';

const adminUrl = inject('adminUrl');
let s: Seed;
let db: Db;

beforeAll(async () => {
  s = await seedSchools(adminUrl);
  db = createDb(inject('workerUrl'), { maxConnections: 8 });
});

afterAll(async () => {
  await db?.destroy();
});

const setLimit = (schoolId: string, micros: number) =>
  asAdmin(adminUrl, (c) =>
    c.query('update app.ai_budgets set monthly_limit_micros = $2 where school_id = $1', [
      schoolId,
      micros,
    ]),
  );

const reserve = (userId: string, schoolId: string | null, micros: number) =>
  withTenant(db, { userId, schoolId }, (tx) =>
    sql<{ month: Date | null }>`select app.ai_reserve(${micros}) as month`.execute(tx),
  ).then((r) => r.rows[0]?.month ?? null);

const spend = (schoolId: string) =>
  asAdmin(adminUrl, (c) =>
    c.query('select spent_micros, reserved_micros from app.ai_spend where school_id = $1', [
      schoolId,
    ]),
  ).then((r) => r.rows[0] as { spent_micros: string; reserved_micros: string } | undefined);

describe('AI budget', () => {
  it('refuses spend when the budget is zero (the default)', async () => {
    expect(await reserve(s.users.aTeacher, s.schoolA, 1000)).toBeNull();
  });

  it('reserves up to the limit and settles the real cost', async () => {
    await setLimit(s.schoolA, 1000);
    const month = await reserve(s.users.aTeacher, s.schoolA, 400);
    expect(month).toBeInstanceOf(Date);
    expect(await reserve(s.users.aTeacher, s.schoolA, 400)).toBeInstanceOf(Date);
    expect(await reserve(s.users.aTeacher, s.schoolA, 400)).toBeNull();

    await withTenant(db, { userId: s.users.aTeacher, schoolId: s.schoolA }, (tx) =>
      sql`select app.ai_settle(${month}, ${400}, ${300})`.execute(tx),
    );
    expect(await spend(s.schoolA)).toEqual({ spent_micros: '300', reserved_micros: '400' });
  });

  it('never overspends under concurrent reservations', async () => {
    await setLimit(s.schoolB, 10_000);
    const results = await Promise.all(
      Array.from({ length: 50 }, () => reserve(s.users.bTeacher, s.schoolB, 1000)),
    );
    expect(results.filter((m) => m !== null)).toHaveLength(10);
    expect(await spend(s.schoolB)).toEqual({ spent_micros: '0', reserved_micros: '10000' });
  });

  it('cannot reserve without a school, or against a school the user is not in', async () => {
    await expect(reserve(s.users.aTeacher, null, 100)).rejects.toMatchObject({ code: '42501' });
    await expect(reserve(s.users.aTeacher, s.schoolB, 100)).rejects.toMatchObject({
      code: '42501',
    });
  });
});
