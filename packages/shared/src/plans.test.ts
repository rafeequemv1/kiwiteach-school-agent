import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN, isPlanKey, PLAN_KEYS, PLANS, planIn, planOf, pricePaise } from './plans';
import { MAX_MONTHLY_AI_MICROS } from './settings';

describe('plans', () => {
  it('lists every plan key once, in order, with the free plan first', () => {
    expect(PLANS.map((p) => p.key)).toEqual([...PLAN_KEYS]);
    expect(PLANS[0]?.key).toBe(DEFAULT_PLAN);
    expect(planOf(DEFAULT_PLAN).pricing).toBe('free');
  });

  it('prices every plan sold online, and keeps limits in range', () => {
    for (const plan of PLANS) {
      if (plan.pricing === 'fixed') {
        expect(pricePaise(plan, 'monthly')).toBeGreaterThan(0);
        expect(pricePaise(plan, 'yearly')).toBeGreaterThan(0);
      } else {
        expect(pricePaise(plan, 'monthly')).toBeNull();
      }
      expect(plan.limits.aiMonthlyMicros).toBeLessThanOrEqual(MAX_MONTHLY_AI_MICROS);
      expect(plan.limits.staffSeats).toBeGreaterThan(0);
    }
  });

  it('gives the free plan the starting AI allowance of a new school (US$5)', () => {
    expect(planOf('starter').limits.aiMonthlyMicros).toBe(5_000_000);
  });

  it('finds a served tier, falling back to the code defaults', () => {
    const gold = { ...planOf('pro'), key: 'gold', title: 'Gold' };
    expect(planIn([gold], 'gold').title).toBe('Gold');
    expect(planIn([gold], 'starter').key).toBe('starter');
    expect(planIn([gold], 'gone').key).toBe('gold');
    expect(isPlanKey('gold_2')).toBe(true);
    expect(isPlanKey('Gold!')).toBe(false);
  });
});
