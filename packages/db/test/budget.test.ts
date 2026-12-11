import { env } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { budgetMonth, createDb, reserveAiSpend, settleAiSpend } from '../src';
import { type Seed, seedSchools } from './helpers';

let s: Seed;
beforeAll(async () => {
  s = await seedSchools();
});
beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('delete from ai_spend'),
    env.DB.prepare('delete from ai_platform_spend'),
  ]);
});

const PLENTY = 1_000_000_000;
const scoped = (schoolId: string) => createDb(env.DB, { userId: s.users.aOwner, schoolId });

async function setLimit(schoolId: string, micros: number) {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = ? where school_id = ?')
    .bind(micros, schoolId)
    .run();
}

async function spend(schoolId: string) {
  return env.DB.prepare(
    'select spent_micros, reserved_micros from ai_spend where school_id = ? and month = ?',
  )
    .bind(schoolId, budgetMonth())
    .first<{ spent_micros: number; reserved_micros: number }>();
}

async function platformSpend() {
  return env.DB.prepare(
    'select spent_micros, reserved_micros from ai_platform_spend where month = ?',
  )
    .bind(budgetMonth())
    .first<{ spent_micros: number; reserved_micros: number }>();
}

describe('AI budget', () => {
  it('refuses spend when the budget is zero (the default)', async () => {
    await setLimit(s.schoolA, 0);
    expect(await reserveAiSpend(scoped(s.schoolA), 1, PLENTY)).toEqual({ refused: 'school' });
    expect((await platformSpend())?.reserved_micros).toBe(0);
  });

  it('reserves up to the limit and settles the real cost', async () => {
    await setLimit(s.schoolA, 1000);
    const db = scoped(s.schoolA);
    const month = budgetMonth();
    expect(await reserveAiSpend(db, 600, PLENTY)).toEqual({ month });
    expect(await reserveAiSpend(db, 500, PLENTY)).toEqual({ refused: 'school' });
    await settleAiSpend(db, month, 600, 250);
    expect(await spend(s.schoolA)).toEqual({ spent_micros: 250, reserved_micros: 0 });
    expect(await platformSpend()).toEqual({ spent_micros: 250, reserved_micros: 0 });
    expect(await reserveAiSpend(db, 750, PLENTY)).toEqual({ month });
    expect(await reserveAiSpend(db, 1, PLENTY)).toEqual({ refused: 'school' });
  });

  it('never overspends under concurrent reservations', async () => {
    await setLimit(s.schoolB, 10_000);
    const db = scoped(s.schoolB);
    const results = await Promise.all(
      Array.from({ length: 40 }, () => reserveAiSpend(db, 300, PLENTY)),
    );
    expect(results.filter((r) => 'month' in r)).toHaveLength(33);
    expect((await spend(s.schoolB))?.reserved_micros).toBe(9_900);
    expect((await platformSpend())?.reserved_micros).toBe(9_900);
  });

  it('caps the total across schools, both or neither, even concurrently', async () => {
    await setLimit(s.schoolA, PLENTY);
    await setLimit(s.schoolB, PLENTY);
    const results = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        reserveAiSpend(scoped(i % 2 ? s.schoolA : s.schoolB), 300, 9_000),
      ),
    );
    expect(results.filter((r) => 'month' in r)).toHaveLength(30);
    expect(results.filter((r) => 'refused' in r && r.refused === 'platform')).toHaveLength(10);
    const a = (await spend(s.schoolA))?.reserved_micros ?? 0;
    const b = (await spend(s.schoolB))?.reserved_micros ?? 0;
    expect(a + b).toBe(9_000);
    expect((await platformSpend())?.reserved_micros).toBe(9_000);

    // Settling frees room under the cap for everyone.
    await settleAiSpend(scoped(s.schoolA), budgetMonth(), 300, 100);
    expect(await platformSpend()).toEqual({ spent_micros: 100, reserved_micros: 8_700 });
    expect(await reserveAiSpend(scoped(s.schoolB), 200, 9_000)).toEqual({ month: budgetMonth() });
    expect(await reserveAiSpend(scoped(s.schoolB), 1, 9_000)).toEqual({ refused: 'platform' });
  });

  it('leaves the school untouched when the platform refuses', async () => {
    await setLimit(s.schoolA, PLENTY);
    expect(await reserveAiSpend(scoped(s.schoolA), 300, 299)).toEqual({ refused: 'platform' });
    expect((await spend(s.schoolA))?.reserved_micros).toBe(0);
    expect(await reserveAiSpend(scoped(s.schoolA), 300, 0)).toEqual({ refused: 'platform' });
  });

  it('needs a school scope and positive amounts', async () => {
    const noSchool = createDb(env.DB, { userId: s.users.aOwner });
    await expect(reserveAiSpend(noSchool, 10, PLENTY)).rejects.toThrow(/school scope/);
    await expect(reserveAiSpend(scoped(s.schoolA), 0, PLENTY)).rejects.toThrow(RangeError);
    await expect(reserveAiSpend(scoped(s.schoolA), 1, -1)).rejects.toThrow(RangeError);
    await expect(settleAiSpend(scoped(s.schoolA), '1999-01', 1, 1)).rejects.toThrow(
      /No reservation/,
    );
  });

  it('keeps the platform total away from scopes without a school, and never deleted', async () => {
    const noSchool = createDb(env.DB, { userId: s.users.aOwner });
    await expect(
      noSchool.query.selectFrom('ai_platform_spend').select('month').execute(),
    ).rejects.toThrow(/not limited/);
    await expect(
      scoped(s.schoolA).query.deleteFrom('ai_platform_spend').where('month', '=', 'x').execute(),
    ).rejects.toThrow(/never deleted/);
    await expect(
      scoped(s.schoolA)
        .query.updateTable('ai_platform_spend')
        .set({ month: '2000-01' })
        .where('month', '=', budgetMonth())
        .execute(),
    ).rejects.toThrow(/cannot be updated/);
  });
});
