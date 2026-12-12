import type { TenantDb } from '@kiwiteach/db';
import { type BillingInterval, DEFAULT_PLAN, type PlanKey } from '@kiwiteach/shared';
import type { Compilable } from 'kysely';
import { planFor } from './tiers';

/**
 * A school's plan and what comes with it, written as statements for one D1
 * batch so the plan and its entitlements change together or not at all:
 *
 * - school_plans: the plan itself;
 * - ai_budgets: the plan's monthly AI allowance (only when the plan changes,
 *   so an operator's later adjustment survives renewals);
 * - question banks: none to write, school_question_banks includes the
 *   plan's banks (plan_question_banks) for as long as the school is on it.
 *
 * Seat limits and feature flags are read from the plan when needed.
 */

export interface CurrentPlan {
  plan_key: PlanKey;
  status: 'active' | 'on_hold';
  source: 'dodo' | 'operator';
  subscription_id: string | null;
}

export interface PlanChange {
  plan: PlanKey;
  source: 'dodo' | 'operator';
  status?: 'active' | 'on_hold';
  interval?: BillingInterval | null;
  subscriptionId?: string | null;
  renewsAt?: number | null;
  cancelAtPeriodEnd?: boolean;
}

export async function currentPlan(db: TenantDb, schoolId: string): Promise<CurrentPlan | null> {
  const row = await db.query
    .selectFrom('school_plans')
    .select(['plan_key', 'status', 'source', 'subscription_id'])
    .where('school_id', '=', schoolId)
    .executeTakeFirst();
  return row ?? null;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

export async function planStatements(
  db: TenantDb,
  schoolId: string,
  was: CurrentPlan | null,
  change: PlanChange,
): Promise<Compilable<unknown>[]> {
  const q = db.query;
  const fields = {
    plan_key: change.plan,
    status: change.status ?? 'active',
    source: change.source,
    billing_interval: change.interval ?? null,
    subscription_id: change.subscriptionId ?? null,
    renews_at: change.renewsAt ?? null,
    cancel_at_period_end: change.cancelAtPeriodEnd ? 1 : 0,
    updated_at: nowSeconds(),
  };
  const statements: Compilable<unknown>[] = [
    q
      .insertInto('school_plans')
      .values({ school_id: schoolId, ...fields })
      .onConflict((oc) => oc.column('school_id').doUpdateSet(fields)),
  ];
  if ((was?.plan_key ?? DEFAULT_PLAN) !== change.plan) {
    const limit = (await planFor(db, change.plan)).limits.aiMonthlyMicros;
    statements.push(
      q
        .insertInto('ai_budgets')
        .values({ school_id: schoolId, monthly_limit_micros: limit, updated_at: nowSeconds() })
        .onConflict((oc) =>
          oc
            .column('school_id')
            .doUpdateSet({ monthly_limit_micros: limit, updated_at: nowSeconds() }),
        ),
    );
  }
  return statements;
}
