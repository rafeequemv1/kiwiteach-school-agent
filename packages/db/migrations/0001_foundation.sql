-- 0001 foundation: tenancy, profiles, audit log, AI budgets.
--
-- Every table lives in the private schema `app`, which the Supabase Data API
-- does not expose. The Worker connects (through Hyperdrive) as `kt_worker`:
-- no BYPASSRLS, no direct writes to sensitive tables. Each request runs in a
-- transaction that first calls app.set_context(), which sets the user, school
-- and request id for that transaction only; the policies below check them
-- against real memberships.

-- Roles are cluster-wide, so create only if missing. The password is set
-- outside migrations and never committed.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'kt_worker') then
    create role kt_worker nologin noinherit nobypassrls;
  end if;
end
$$;

alter role kt_worker set statement_timeout = '5s';
alter role kt_worker set idle_in_transaction_session_timeout = '15s';

create schema app;
revoke all on schema app from public;
grant usage on schema app to kt_worker;

create type app.member_role as enum ('owner', 'admin', 'teacher', 'student');
create type app.member_status as enum ('active', 'invited', 'suspended');

-- The signed-in user for this transaction. Defined before the tables because
-- column defaults use it.
create function app.current_user_id() returns uuid
language sql stable
set search_path = ''
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- Tables -------------------------------------------------------------------

create table app.profiles (
  id uuid primary key, -- the sign-in user id (JWT sub)
  email text check (email is null or length(email) <= 320),
  display_name text check (display_name is null or length(display_name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table app.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120 and name = btrim(name)),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  created_by uuid not null references app.profiles (id),
  created_at timestamptz not null default now()
);
create index schools_created_by_idx on app.schools (created_by);

create table app.memberships (
  school_id uuid not null references app.schools (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  role app.member_role not null,
  status app.member_status not null default 'active',
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create index memberships_user_id_idx on app.memberships (user_id);

create table app.audit_log (
  id bigint generated always as identity primary key,
  school_id uuid references app.schools (id) on delete set null,
  actor_id uuid not null default app.current_user_id(),
  action text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),
  target text,
  request_id text default nullif(current_setting('app.request_id', true), ''),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_school_created_idx on app.audit_log (school_id, created_at desc);

-- Money is stored in micro-dollars (1 USD = 1,000,000) as bigint.
create table app.ai_budgets (
  school_id uuid primary key references app.schools (id) on delete cascade,
  monthly_limit_micros bigint not null default 0 check (monthly_limit_micros >= 0),
  updated_at timestamptz not null default now()
);

create table app.ai_spend (
  school_id uuid not null references app.schools (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  spent_micros bigint not null default 0 check (spent_micros >= 0),
  reserved_micros bigint not null default 0 check (reserved_micros >= 0),
  primary key (school_id, month)
);

create table app.ai_usage (
  id bigint generated always as identity primary key,
  school_id uuid not null references app.schools (id) on delete cascade,
  user_id uuid not null default app.current_user_id(),
  task text not null,
  model text not null,
  prompt_version text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_micros bigint not null default 0 check (cost_micros >= 0),
  request_id text default nullif(current_setting('app.request_id', true), ''),
  created_at timestamptz not null default now()
);
create index ai_usage_school_created_idx on app.ai_usage (school_id, created_at);

-- Request context ------------------------------------------------------------

-- The school only counts if the user really is an active member of it.
create function app.current_school_id() returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.school_id
  from app.memberships m
  where m.user_id = app.current_user_id()
    and m.school_id = nullif(current_setting('app.school_id', true), '')::uuid
    and m.status = 'active'
$$;

create function app.current_member_role() returns app.member_role
language sql stable security definer
set search_path = ''
as $$
  select m.role
  from app.memberships m
  where m.user_id = app.current_user_id()
    and m.school_id = nullif(current_setting('app.school_id', true), '')::uuid
    and m.status = 'active'
$$;

create function app.my_school_ids() returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.school_id
  from app.memberships m
  where m.user_id = app.current_user_id()
    and m.status = 'active'
$$;

-- The first statement of every request transaction. The values are
-- transaction-local (is_local = true), so a pooled connection never carries
-- them into another request. Returns the user's role in the school, or null
-- when there is no school or the user is not an active member of it, so the
-- API learns the role without a second round trip.
create function app.set_context(p_user_id uuid, p_school_id uuid, p_request_id text)
returns app.member_role
language plpgsql volatile
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'user id is required' using errcode = '22004';
  end if;
  perform set_config('app.user_id', p_user_id::text, true);
  perform set_config('app.school_id', coalesce(p_school_id::text, ''), true);
  perform set_config('app.request_id', coalesce(left(p_request_id, 64), ''), true);
  return app.current_member_role();
end
$$;

-- Row-level security ---------------------------------------------------------

alter table app.profiles enable row level security;
alter table app.schools enable row level security;
alter table app.memberships enable row level security;
alter table app.audit_log enable row level security;
alter table app.ai_budgets enable row level security;
alter table app.ai_spend enable row level security;
alter table app.ai_usage enable row level security;

create policy profiles_select on app.profiles for select to kt_worker
  using (
    id = (select app.current_user_id())
    or id in (
      select m.user_id from app.memberships m
      where m.school_id = (select app.current_school_id())
    )
  );
create policy profiles_insert on app.profiles for insert to kt_worker
  with check (id = (select app.current_user_id()));
create policy profiles_update on app.profiles for update to kt_worker
  using (id = (select app.current_user_id()))
  with check (id = (select app.current_user_id()));

create policy schools_select on app.schools for select to kt_worker
  using (id in (select app.my_school_ids()));

-- Students see only their own membership; staff see their school's members.
create policy memberships_select on app.memberships for select to kt_worker
  using (
    user_id = (select app.current_user_id())
    or (
      school_id = (select app.current_school_id())
      and (select app.current_member_role()) in ('owner', 'admin', 'teacher')
    )
  );

create policy audit_log_insert on app.audit_log for insert to kt_worker
  with check (
    actor_id = (select app.current_user_id())
    and (school_id is null or school_id = (select app.current_school_id()))
  );
create policy audit_log_select on app.audit_log for select to kt_worker
  using (
    school_id = (select app.current_school_id())
    and (select app.current_member_role()) in ('owner', 'admin')
  );

create policy ai_budgets_select on app.ai_budgets for select to kt_worker
  using (
    school_id = (select app.current_school_id())
    and (select app.current_member_role()) in ('owner', 'admin')
  );

create policy ai_usage_insert on app.ai_usage for insert to kt_worker
  with check (
    school_id = (select app.current_school_id())
    and user_id = (select app.current_user_id())
  );
create policy ai_usage_select on app.ai_usage for select to kt_worker
  using (
    school_id = (select app.current_school_id())
    and (select app.current_member_role()) in ('owner', 'admin')
  );

-- ai_spend has no policies on purpose: only the functions below touch it.

-- Write paths that need more than a policy ------------------------------------

create function app.create_school(p_name text, p_slug text) returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- Lock the creator's profile so two concurrent calls cannot both pass the cap.
  perform 1 from app.profiles p where p.id = v_user for update;
  if not found then
    raise exception 'profile missing' using errcode = 'P0002';
  end if;
  if (select count(*) from app.schools s where s.created_by = v_user) >= 10 then
    raise exception 'school limit reached' using errcode = 'P0001', hint = 'school_limit';
  end if;
  insert into app.schools (name, slug, created_by) values (p_name, p_slug, v_user)
  returning id into v_id;
  insert into app.memberships (school_id, user_id, role) values (v_id, v_user, 'owner');
  insert into app.ai_budgets (school_id) values (v_id);
  insert into app.audit_log (school_id, actor_id, action, target)
  values (v_id, v_user, 'school.create', p_slug);
  return v_id;
end
$$;

-- Reserve AI spend before calling a model. Returns the month the money was
-- reserved in, or null when the school's monthly budget would be exceeded.
create function app.ai_reserve(p_estimate_micros bigint) returns date
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
  v_limit bigint;
  v_ok boolean;
begin
  if v_school is null then
    raise exception 'no school in context' using errcode = '42501';
  end if;
  if p_estimate_micros is null or p_estimate_micros <= 0 then
    raise exception 'estimate must be positive' using errcode = '22023';
  end if;
  select b.monthly_limit_micros into v_limit from app.ai_budgets b where b.school_id = v_school;
  if v_limit is null then
    return null;
  end if;
  insert into app.ai_spend (school_id, month) values (v_school, v_month) on conflict do nothing;
  update app.ai_spend s
     set reserved_micros = s.reserved_micros + p_estimate_micros
   where s.school_id = v_school
     and s.month = v_month
     and s.spent_micros + s.reserved_micros + p_estimate_micros <= v_limit
  returning true into v_ok;
  return case when v_ok then v_month end;
end
$$;

-- Settle a reservation with the real cost once the model call has finished.
create function app.ai_settle(p_month date, p_estimate_micros bigint, p_actual_micros bigint)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
begin
  if v_school is null then
    raise exception 'no school in context' using errcode = '42501';
  end if;
  if p_estimate_micros < 0 or p_actual_micros < 0 then
    raise exception 'amounts must not be negative' using errcode = '22023';
  end if;
  update app.ai_spend s
     set reserved_micros = greatest(s.reserved_micros - p_estimate_micros, 0),
         spent_micros = s.spent_micros + p_actual_micros
   where s.school_id = v_school
     and s.month = p_month;
  if not found then
    raise exception 'no reservation for that month' using errcode = 'P0002';
  end if;
end
$$;

-- Grants: nothing by default, then exactly what the Worker needs -------------

revoke all on all tables in schema app from public;
revoke execute on all functions in schema app from public;

grant select, insert (id, email, display_name), update (email, display_name)
  on app.profiles to kt_worker;
grant select on app.schools, app.memberships, app.ai_budgets to kt_worker;
-- actor_id, user_id and request_id come from the request context through
-- column defaults, so the Worker cannot write someone else's into a row.
grant select, insert (school_id, action, target, meta) on app.audit_log to kt_worker;
grant select,
  insert (school_id, task, model, prompt_version, input_tokens, output_tokens, cost_micros)
  on app.ai_usage to kt_worker;

grant execute on function
  app.current_user_id(),
  app.current_school_id(),
  app.current_member_role(),
  app.my_school_ids(),
  app.set_context(uuid, uuid, text),
  app.create_school(text, text),
  app.ai_reserve(bigint),
  app.ai_settle(date, bigint, bigint)
to kt_worker;
