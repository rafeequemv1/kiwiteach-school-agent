-- Subscription tiers in D1 (Admin > Subscriptions), so operators can create,
-- edit and retire plans without a deploy. The three plans that lived in code
-- (packages/shared/src/plans.ts) are seeded with the same values; the public
-- pricing page still shows those defaults.
--
-- plan_key columns held a fixed list ('starter', 'pro', 'enterprise'); they
-- are rebuilt to accept any tier key. Keys are lowercase slugs.
pragma defer_foreign_keys = on;

create table plan_tiers (
  key text primary key check (length(key) between 2 and 40 and key not glob '*[^a-z0-9_]*'),
  title text not null check (length(title) between 1 and 60),
  description text not null default '' check (length(description) <= 300),
  pricing text not null check (pricing in ('free', 'fixed', 'custom')),
  monthly_paise integer check (monthly_paise is null or monthly_paise >= 0),
  yearly_paise integer check (yearly_paise is null or yearly_paise >= 0),
  highlight integer not null default 0 check (highlight in (0, 1)),
  badge text check (badge is null or length(badge) between 1 and 30),
  button_text text not null default 'Choose' check (length(button_text) between 1 and 40),
  features text not null default '[]' check (json_valid(features) and length(features) <= 4000),
  ai_monthly_micros integer not null default 0 check (ai_monthly_micros >= 0),
  staff_seats integer not null default 0 check (staff_seats >= 0),
  student_seats integer not null default 0 check (student_seats >= 0),
  flags text not null default '{}' check (json_valid(flags) and length(flags) <= 1000),
  -- Dodo product ids for this tier; when unset, the DODO_PRODUCT_<KEY>_<INTERVAL> vars apply.
  product_monthly text check (product_monthly is null or length(product_monthly) between 1 and 64),
  product_yearly text check (product_yearly is null or length(product_yearly) between 1 and 64),
  active integer not null default 1 check (active in (0, 1)),
  sort_order integer not null default 0,
  updated_at integer not null default (unixepoch())
) strict, without rowid;

insert into plan_tiers (key, title, description, pricing, monthly_paise, yearly_paise, highlight,
  badge, button_text, features, ai_monthly_micros, staff_seats, student_seats, flags, sort_order)
values
  ('starter', 'Starter',
   'For individual teachers getting started with AI test papers and a single class.',
   'free', 0, 0, 0, null, 'Start free',
   '["Core question bank access","Limited test generations per month","Community support","Single teacher workspace"]',
   5000000, 3, 60,
   '{"onlineExams":true,"studentProfiles":true,"reports":false,"prioritySupport":false}', 0),
  ('pro', 'Pro',
   'For institutes running online exams, student rosters, and scaled test series.',
   'fixed', 199900, 1999900, 1, 'Most popular', 'Get Pro',
   '["Unlimited paper tests & scheduling","Online exams & proctoring basics","Student profiles & classes","OMR & performance reports","Email support"]',
   50000000, 25, 1000,
   '{"onlineExams":true,"studentProfiles":true,"reports":true,"prioritySupport":false}', 1),
  ('enterprise', 'Enterprise',
   'Custom rollout, SSO, dedicated support, and compliance for large chains.',
   'custom', null, null, 0, null, 'Talk to sales',
   '["Everything in Pro","Custom integrations & SLAs","Onboarding & training","Dedicated success manager"]',
   200000000, 200, 10000,
   '{"onlineExams":true,"studentProfiles":true,"reports":true,"prioritySupport":true}', 2);

drop view school_question_banks;

create table school_plans_new (
  school_id text primary key references schools (id) on delete cascade,
  plan_key text not null check (length(plan_key) between 2 and 40 and plan_key not glob '*[^a-z0-9_]*'),
  status text not null default 'active' check (status in ('active', 'on_hold')),
  source text not null check (source in ('dodo', 'operator')),
  billing_interval text check (billing_interval is null or billing_interval in ('monthly', 'yearly')),
  subscription_id text check (subscription_id is null or length(subscription_id) between 1 and 64),
  renews_at integer,
  cancel_at_period_end integer not null default 0 check (cancel_at_period_end in (0, 1)),
  updated_at integer not null default (unixepoch())
) strict, without rowid;
insert into school_plans_new select * from school_plans;
drop table school_plans;
alter table school_plans_new rename to school_plans;

create table subscriptions_new (
  id text primary key check (length(id) between 1 and 64),
  school_id text not null references schools (id) on delete cascade,
  plan_key text not null check (length(plan_key) between 2 and 40 and plan_key not glob '*[^a-z0-9_]*'),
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
  event_at integer not null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
insert into subscriptions_new select * from subscriptions;
drop table subscriptions;
alter table subscriptions_new rename to subscriptions;
create index subscriptions_school on subscriptions (school_id, updated_at);

create table billing_checkouts_new (
  id text primary key check (length(id) between 1 and 128),
  school_id text not null references schools (id) on delete cascade,
  user_id text references users (id) on delete set null,
  plan_key text not null check (length(plan_key) between 2 and 40 and plan_key not glob '*[^a-z0-9_]*'),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  status text not null default 'open' check (status in ('open', 'completed')),
  created_at integer not null default (unixepoch())
) strict;
insert into billing_checkouts_new select * from billing_checkouts;
drop table billing_checkouts;
alter table billing_checkouts_new rename to billing_checkouts;
create index billing_checkouts_school on billing_checkouts (school_id, created_at);

-- A deleted tier takes its banks with it.
create table plan_question_banks_new (
  plan_key text not null references plan_tiers (key) on delete cascade,
  kb_id text not null references knowledge_bases (id) on delete cascade,
  created_at integer not null default (unixepoch()),
  primary key (plan_key, kb_id)
) strict, without rowid;
insert into plan_question_banks_new select * from plan_question_banks;
drop table plan_question_banks;
alter table plan_question_banks_new rename to plan_question_banks;

create view school_question_banks as
  select school_id, kb_id from question_bank_grants
  union
  select s.id as school_id, k.id as kb_id
  from schools s join knowledge_bases k on k.is_catalog = 1
  union
  select s.id as school_id, pb.kb_id
  from schools s
  left join school_plans sp on sp.school_id = s.id
  join plan_question_banks pb on pb.plan_key = coalesce(sp.plan_key, 'starter');
