import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Staff codes find one school; operators set every school's AI allowance and banks. */
let s: Seed;
const code = 'K7Q2M9X4TP';

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.prepare('update schools set staff_code = ? where id = ?')
    .bind(code, s.schoolA)
    .run();
});

describe('settings rules', () => {
  it('lets anyone find a school by its whole staff code, and nothing more', async () => {
    const db = createDb(env.DB, { userId: s.users.outsider }).query;
    const found = await db
      .selectFrom('schools')
      .select('id')
      .where('staff_code', '=', code)
      .execute();
    expect(found.map((r) => r.id)).toEqual([s.schoolA]);
    await expect(
      db.selectFrom('schools').select('id').where('staff_code', 'like', 'K%').execute(),
    ).rejects.toThrow();
    await expect(
      db.updateTable('schools').set({ name: 'Mine' }).where('staff_code', '=', code).execute(),
    ).rejects.toThrow();
  });

  it('keeps budgets and grants out of school hands but open to operators', async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    await expect(
      owner
        .insertInto('question_bank_grants')
        .values({ school_id: s.schoolA, kb_id: 'x' })
        .execute(),
    ).rejects.toThrow();
    const reviewer = createDb(env.DB, { userId: s.users.bOwner, platform: ['reviewer'] }).query;
    await expect(reviewer.selectFrom('ai_budgets').select('school_id').execute()).rejects.toThrow();
    const operator = createDb(env.DB, { userId: s.users.bOwner, platform: ['operator'] }).query;
    await operator
      .updateTable('ai_budgets')
      .set({ monthly_limit_micros: 7 })
      .where('school_id', '=', s.schoolA)
      .execute();
    const all = await operator.selectFrom('ai_budgets').select('monthly_limit_micros').execute();
    expect(all.map((b) => b.monthly_limit_micros)).toContain(7);
    const members = await operator.selectFrom('memberships').select('user_id').execute();
    expect(members.length).toBeGreaterThanOrEqual(8);
  });
});
