-- Question banks that come with a plan (the old app's
-- subscription_tier_knowledge_base_access). Operators choose them in Admin >
-- Billing. A school may use a collection when it is in the catalog, granted
-- to the school, or included in the school's current plan (no plan row:
-- starter), so a plan change grants and takes away its banks at once.
create table plan_question_banks (
  plan_key text not null check (plan_key in ('starter', 'pro', 'enterprise')),
  kb_id text not null references knowledge_bases (id) on delete cascade,
  created_at integer not null default (unixepoch()),
  primary key (plan_key, kb_id)
) strict, without rowid;

drop view school_question_banks;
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
