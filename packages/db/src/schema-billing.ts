import type { Generated } from 'kysely';

/** Paid plans (migrations 0033 and 0034, decision 0017). Times are Unix seconds. */

/** A plan_tiers key (migration 0059 opened the fixed list). */
export type PlanKeyColumn = string;
export type IntervalColumn = 'monthly' | 'yearly';

export interface SchoolPlansTable {
  school_id: string;
  plan_key: PlanKeyColumn;
  status: Generated<'active' | 'on_hold'>;
  source: 'dodo' | 'operator';
  billing_interval: IntervalColumn | null;
  subscription_id: string | null;
  renews_at: number | null;
  cancel_at_period_end: Generated<number>;
  updated_at: Generated<number>;
}

export interface SubscriptionsTable {
  id: string;
  school_id: string;
  plan_key: PlanKeyColumn;
  billing_interval: IntervalColumn;
  status: 'pending' | 'active' | 'on_hold' | 'cancelled' | 'failed' | 'expired';
  product_id: string;
  customer_id: string | null;
  started_by: string | null;
  renews_at: number | null;
  cancel_at_period_end: Generated<number>;
  amount_minor: number | null;
  currency: string | null;
  event_at: number;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface PaymentsTable {
  id: string;
  school_id: string;
  subscription_id: string | null;
  status: string;
  amount_minor: number;
  currency: string;
  refund_note: string | null;
  refund_noted_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface BillingEventsTable {
  id: string;
  school_id: string;
  type: string;
  received_at: Generated<number>;
}

export interface BillingCheckoutsTable {
  id: string;
  school_id: string;
  user_id: string | null;
  plan_key: PlanKeyColumn;
  billing_interval: IntervalColumn;
  status: Generated<'open' | 'completed'>;
  created_at: Generated<number>;
}

export interface PlanQuestionBanksTable {
  plan_key: PlanKeyColumn;
  kb_id: string;
  created_at: Generated<number>;
}

export interface BillingDB {
  school_plans: SchoolPlansTable;
  subscriptions: SubscriptionsTable;
  payments: PaymentsTable;
  billing_events: BillingEventsTable;
  billing_checkouts: BillingCheckoutsTable;
  plan_question_banks: PlanQuestionBanksTable;
}

export const BILLING_COLUMNS = {
  school_plans: [
    'school_id',
    'plan_key',
    'status',
    'source',
    'billing_interval',
    'subscription_id',
    'renews_at',
    'cancel_at_period_end',
    'updated_at',
  ],
  subscriptions: [
    'id',
    'school_id',
    'plan_key',
    'billing_interval',
    'status',
    'product_id',
    'customer_id',
    'started_by',
    'renews_at',
    'cancel_at_period_end',
    'amount_minor',
    'currency',
    'event_at',
    'created_at',
    'updated_at',
  ],
  payments: [
    'id',
    'school_id',
    'subscription_id',
    'status',
    'amount_minor',
    'currency',
    'refund_note',
    'refund_noted_by',
    'created_at',
    'updated_at',
  ],
  billing_events: ['id', 'school_id', 'type', 'received_at'],
  billing_checkouts: [
    'id',
    'school_id',
    'user_id',
    'plan_key',
    'billing_interval',
    'status',
    'created_at',
  ],
  plan_question_banks: ['plan_key', 'kb_id', 'created_at'],
} as const;
