-- Paid plans through Dodo Payments (decision 0017). Every table here belongs
-- to one school; the payment provider's webhook writes them only after its
-- signature was checked, inside that school's scope (apps/api/src/billing).
-- Amounts are in the currency's smallest unit (paise); times are Unix seconds.

-- The plan a school is on now. No row means the free plan (starter).
create table school_plans (
  school_id text primary key references schools (id) on delete cascade,
  plan_key text not null check (plan_key in ('starter', 'pro', 'enterprise')),
  status text not null default 'active' check (status in ('active', 'on_hold')),
  source text not null check (source in ('dodo', 'operator')),
  billing_interval text check (billing_interval is null or billing_interval in ('monthly', 'yearly')),
  subscription_id text check (subscription_id is null or length(subscription_id) between 1 and 64),
  renews_at integer,
  cancel_at_period_end integer not null default 0 check (cancel_at_period_end in (0, 1)),
  updated_at integer not null default (unixepoch())
) strict, without rowid;

-- Each Dodo subscription, as its latest event described it.
create table subscriptions (
  id text primary key check (length(id) between 1 and 64),
  school_id text not null references schools (id) on delete cascade,
  plan_key text not null check (plan_key in ('starter', 'pro', 'enterprise')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  status text not null
    check (status in ('pending', 'active', 'on_hold', 'cancelled', 'failed', 'expired')),
  product_id text not null check (length(product_id) between 1 and 64),
  customer_id text check (customer_id is null or length(customer_id) between 1 and 64),
  started_by text references users (id) on delete set null,
  renews_at integer,
  cancel_at_period_end integer not null default 0 check (cancel_at_period_end in (0, 1)),
  amount_minor integer check (amount_minor is null or amount_minor >= 0),
  currency text check (currency is null or length(currency) = 3),
  -- The time of the newest event applied, so an older one arriving late is ignored.
  event_at integer not null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index subscriptions_school on subscriptions (school_id, updated_at);

-- Each charge. Refunds happen in Dodo's dashboard; operators note why here.
create table payments (
  id text primary key check (length(id) between 1 and 64),
  school_id text not null references schools (id) on delete cascade,
  subscription_id text check (subscription_id is null or length(subscription_id) between 1 and 64),
  status text not null check (length(status) between 1 and 40 and status not glob '*[^a-z_]*'),
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null check (length(currency) = 3),
  refund_note text check (refund_note is null or length(refund_note) between 1 and 500),
  refund_noted_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index payments_school on payments (school_id, created_at);
create index payments_created on payments (created_at);

-- Webhook deliveries already applied (their webhook-id), so a retry or a
-- replay changes nothing.
create table billing_events (
  id text primary key check (length(id) between 1 and 128),
  school_id text not null references schools (id) on delete cascade,
  type text not null check (length(type) between 1 and 64),
  received_at integer not null default (unixepoch())
) strict, without rowid;
create index billing_events_school on billing_events (school_id, received_at);

-- Checkouts started from Settings, to show "waiting for payment" on return
-- and to find the school of an event that carries only the session id.
create table billing_checkouts (
  id text primary key check (length(id) between 1 and 128),
  school_id text not null references schools (id) on delete cascade,
  user_id text references users (id) on delete set null,
  plan_key text not null check (plan_key in ('starter', 'pro', 'enterprise')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  status text not null default 'open' check (status in ('open', 'completed')),
  created_at integer not null default (unixepoch())
) strict;
create index billing_checkouts_school on billing_checkouts (school_id, created_at);
