import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { budgetMonth, createDb, reserveAiSpend, settleAiSpend } from '../src';
import { type Seed, seedSchools } from './helpers';

let s: Seed;
beforeAll(async () => {
  s = await seedSchools();
});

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

describe('AI budget', () => {
  it('refuses spend when the budget is zero (the default)', async () => {
    expect(await reserveAiSpend(scoped(s.schoolA), 1)).toBeNull();
  });

  it('reserves up to the limit and settles the real cost', async () => {
    await setLimit(s.schoolA, 1000);
    const db = scoped(s.schoolA);
    const month = await reserveAiSpend(db, 600);
    expect(month).toBe(budgetMonth());
    expect(await reserveAiSpend(db, 500)).toBeNull();
    await settleAiSpend(db, month as string, 600, 250);
    expect(await spend(s.schoolA)).toEqual({ spent_micros: 250, reserved_micros: 0 });
    expect(await reserveAiSpend(db, 750)).toBe(month);
    expect(await reserveAiSpend(db, 1)).toBeNull();
  });

  it('never overspends under concurrent reservations', async () => {
    await setLimit(s.schoolB, 10_000);
    const db = scoped(s.schoolB);
    const results = await Promise.all(Array.from({ length: 40 }, () => reserveAiSpend(db, 300)));
    expect(results.filter(Boolean)).toHaveLength(33);
    expect((await spend(s.schoolB))?.reserved_micros).toBe(9_900);
  });

  it('needs a school scope and positive amounts', async () => {
    const noSchool = createDb(env.DB, { userId: s.users.aOwner });
    await expect(reserveAiSpend(noSchool, 10)).rejects.toThrow(/school scope/);
    await expect(reserveAiSpend(scoped(s.schoolA), 0)).rejects.toThrow(RangeError);
    await expect(settleAiSpend(scoped(s.schoolA), '1999-01', 1, 1)).rejects.toThrow(
      /No reservation/,
    );
  });
});
