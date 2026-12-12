import { env } from 'cloudflare:workers';
import type {
  AdminPlanTiersResponse,
  AdminSchoolDetail,
  BillingResponse,
  BusinessesResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import {
  BILLING,
  budgetOf,
  deliver,
  freshSchool,
  planOf,
  subscriptionEvent,
} from './billing-support';
import { callAs, callWith, type ErrorJson, seed, sessionFor } from './support';

/** Admin > Business (schools grouped, classes and members) and Admin > Subscriptions. */

const operator = crypto.randomUUID();
type Detail = z.infer<typeof AdminSchoolDetail>;
type Tiers = z.infer<typeof AdminPlanTiersResponse>;

beforeAll(async () => {
  await sessionFor(operator);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
});

const tier = (over: Record<string, unknown> = {}) => ({
  title: 'Gold',
  description: 'For big centres',
  pricing: 'fixed',
  monthlyPaise: 299_900,
  yearlyPaise: 2_999_900,
  highlight: false,
  badge: null,
  buttonText: 'Get Gold',
  features: ['Everything in Pro', 'Phone support'],
  aiMonthlyMicros: 80_000_000,
  staffSeats: 50,
  studentSeats: 2000,
  flags: { onlineExams: true, studentProfiles: true, reports: true, prioritySupport: true },
  productMonthly: 'pdt_gold_monthly',
  productYearly: null,
  active: true,
  sortOrder: 3,
  ...over,
});

describe('business', () => {
  it('groups schools under a business and shows classes and members', async () => {
    const school = seed.schoolA;
    await env.DB.prepare(
      "insert into school_classes (id, school_id, name, join_code) values (?, ?, 'Batch A', ?)",
    )
      .bind(crypto.randomUUID(), school, crypto.randomUUID().slice(0, 10))
      .run();
    const created = await callAs<{ id: string }>(operator, '/api/admin/businesses', {
      method: 'POST',
      body: { name: 'Alpha Group' },
    });
    expect(created.status).toBe(200);
    const link = await callAs(operator, `/api/admin/schools/${school}/business`, {
      method: 'PATCH',
      body: { businessId: created.body.id },
    });
    expect(link.status).toBe(200);
    const list = await callAs<z.infer<typeof BusinessesResponse>>(
      operator,
      '/api/admin/businesses',
    );
    expect(list.body.businesses.find((b) => b.id === created.body.id)?.schoolIds).toEqual([school]);

    const detail = await callAs<Detail>(operator, `/api/admin/schools/${school}/detail`);
    expect(detail.status).toBe(200);
    expect(detail.body.businessId).toBe(created.body.id);
    expect(detail.body.classes.map((k) => k.name)).toContain('Batch A');
    expect(detail.body.members.map((m) => m.userId).sort()).toEqual([...seed.members.a].sort());

    const dup = await callAs<ErrorJson>(operator, '/api/admin/businesses', {
      method: 'POST',
      body: { name: 'Alpha Group' },
    });
    expect(dup.status).toBe(409);
    await callAs(operator, `/api/admin/businesses/${created.body.id}`, { method: 'DELETE' });
    const after = await callAs<Detail>(operator, `/api/admin/schools/${school}/detail`);
    expect(after.body.businessId).toBeNull();
  });
});

describe('subscription tiers', () => {
  it('creates a tier that schools see, buy through its own product, and get its limits', async () => {
    const created = await callAs(operator, '/api/admin/plan-tiers', {
      method: 'POST',
      body: { key: 'gold', ...tier() },
    });
    expect(created.status).toBe(200);
    const { school, owner } = await freshSchool();
    const billing = await callWith(BILLING, `/api/schools/${school}/billing`, {
      session: await sessionFor(owner),
    });
    const body = (await billing.json()) as z.infer<typeof BillingResponse>;
    expect(body.plans.map((p) => p.key)).toContain('gold');
    expect(body.purchasable).toContainEqual({ plan: 'gold', interval: 'monthly' });
    expect(body.purchasable).not.toContainEqual({ plan: 'gold', interval: 'yearly' });

    const res = await deliver(
      subscriptionEvent('subscription.active', {
        schoolId: school,
        subId: `sub_gold_${school}`,
        status: 'active',
        productId: 'pdt_gold_monthly',
      }),
    );
    expect(res.status).toBe(200);
    expect((await planOf(school))?.plan_key).toBe('gold');
    expect(await budgetOf(school)).toBe(80_000_000);

    // In use: it can be retired (hidden) but not deleted.
    const del = await callAs<ErrorJson>(operator, '/api/admin/plan-tiers/gold', {
      method: 'DELETE',
    });
    expect(del.status).toBe(409);
    expect(del.body.error.code).toBe('tier_in_use');
    const retire = await callAs(operator, '/api/admin/plan-tiers/gold', {
      method: 'PATCH',
      body: tier({ active: false }),
    });
    expect(retire.status).toBe(200);
    const tiers = await callAs<Tiers>(operator, '/api/admin/plan-tiers');
    expect(tiers.body.tiers.find((t) => t.key === 'gold')).toMatchObject({
      active: false,
      schools: 1,
    });
  });

  it('deletes an unused tier, keeps the default, and checks prices', async () => {
    await callAs(operator, '/api/admin/plan-tiers', {
      method: 'POST',
      body: { key: 'trial_x', ...tier({ productMonthly: null }) },
    });
    const del = await callAs(operator, '/api/admin/plan-tiers/trial_x', { method: 'DELETE' });
    expect(del.status).toBe(200);
    const starter = await callAs<ErrorJson>(operator, '/api/admin/plan-tiers/starter', {
      method: 'DELETE',
    });
    expect(starter.body.error.code).toBe('tier_is_default');
    const noPrice = await callAs<ErrorJson>(operator, '/api/admin/plan-tiers', {
      method: 'POST',
      body: { key: 'cheap', ...tier({ monthlyPaise: null }) },
    });
    expect(noPrice.body.error.code).toBe('tier_price_missing');
    const badKey = await callAs(operator, '/api/admin/plan-tiers', {
      method: 'POST',
      body: { key: 'Bad Key!', ...tier() },
    });
    expect(badKey.status).toBe(400);
  });
});
