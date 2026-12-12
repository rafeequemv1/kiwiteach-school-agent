import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Paid plans: schools read their own, webhooks find rows by provider id, operators manage. */
let s: Seed;
const subId = 'sub_0123456789abcdef';

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      "insert into school_plans (school_id, plan_key, source) values (?, 'pro', 'dodo')",
    ).bind(s.schoolA),
    env.DB.prepare(
      "insert into subscriptions (id, school_id, plan_key, billing_interval, status, product_id, event_at) values (?, ?, 'pro', 'monthly', 'active', 'pdt_1', 1)",
    ).bind(subId, s.schoolA),
  ]);
});

describe('billing rules', () => {
  it("keeps each school's plan and subscriptions to itself", async () => {
    const b = createDb(env.DB, { userId: s.users.bOwner, schoolId: s.schoolB }).query;
    await expect(b.selectFrom('school_plans').select('plan_key').execute()).rejects.toThrow();
    const none = await b
      .selectFrom('school_plans')
      .select('plan_key')
      .where('school_id', '=', s.schoolB)
      .execute();
    expect(none).toEqual([]);
    await expect(
      b.updateTable('subscriptions').set({ status: 'cancelled' }).where('id', '=', subId).execute(),
    ).rejects.toThrow();
  });

  it('finds a subscription by its whole provider id only, for reading', async () => {
    const hook = createDb(env.DB, { userId: 'billing-webhook' }).query;
    const found = await hook
      .selectFrom('subscriptions')
      .select('school_id')
      .where('id', '=', subId)
      .execute();
    expect(found).toEqual([{ school_id: s.schoolA }]);
    await expect(
      hook.selectFrom('subscriptions').select('id').where('id', 'like', 'sub_%').execute(),
    ).rejects.toThrow();
    await expect(
      hook
        .selectFrom('school_plans')
        .select('plan_key')
        .where('school_id', '=', s.schoolA)
        .execute(),
    ).rejects.toThrow();
  });

  it("lets only operators choose a plan's banks", async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    await expect(
      owner.insertInto('plan_question_banks').values({ plan_key: 'pro', kb_id: 'x' }).execute(),
    ).rejects.toThrow();
    await expect(
      owner.selectFrom('plan_question_banks').select('kb_id').execute(),
    ).rejects.toThrow();
    const operator = createDb(env.DB, { userId: s.users.bOwner, platform: ['operator'] }).query;
    const all = await operator.selectFrom('school_plans').select('school_id').execute();
    expect(all.map((r) => r.school_id)).toContain(s.schoolA);
  });
});
