-- KiwiTeach foundation (Cloudflare D1, SQLite).
--
-- D1 has no row-level security, so school isolation is enforced before a
-- query reaches the database: the API's tenant guard (packages/db/src/guard.ts)
-- refuses any query on a school-owned table that is not filtered to exactly
-- the signed-in school. See docs/decisions/0003-all-cloudflare.md.
--
-- Conventions: ids are UUID text; times are Unix seconds (integer); every
-- table is STRICT so SQLite enforces column types; checks mirror the zod
-- contract in packages/shared. D1 enforces foreign keys.

-- People and sign-in -----------------------------------------------------------

create table users (
  id text primary key check (length(id) = 36),
  email text not null unique check (email = lower(email) and length(email) between 3 and 254),
  display_name text check (display_name is null or length(display_name) between 1 and 120),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

-- External sign-ins linked to a user (Google today).
create table user_identities (
  provider text not null check (provider in ('google')),
  subject text not null check (length(subject) between 1 and 255),
  user_id text not null references users (id) on delete cascade,
  created_at integer not null default (unixepoch()),
  primary key (provider, subject)
) strict, without rowid;
create index user_identities_user on user_identities (user_id);

-- The latest sign-in code per email address, stored as a keyed hash, plus a
-- daily send counter. A used or expired code stays (expires_at in the past)
-- so the counter survives; a daily job deletes old rows.
create table email_codes (
  email text primary key check (email = lower(email)),
  code_hash text not null check (length(code_hash) = 64),
  attempts integer not null default 0 check (attempts >= 0),
  expires_at integer not null,
  created_at integer not null default (unixepoch()),
  send_day text not null check (send_day glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  sends integer not null default 1 check (sends >= 1)
) strict, without rowid;

-- Signed-in browsers. The cookie holds a random token; only its SHA-256 is stored.
create table sessions (
  token_hash text primary key check (length(token_hash) = 64),
  user_id text not null references users (id) on delete cascade,
  created_at integer not null default (unixepoch()),
  refreshed_at integer not null default (unixepoch()),
  expires_at integer not null
) strict, without rowid;
create index sessions_user on sessions (user_id);
create index sessions_expires on sessions (expires_at);

-- Schools and who belongs to them ---------------------------------------------

create table schools (
  id text primary key check (length(id) = 36),
  name text not null check (length(trim(name)) between 2 and 120),
  slug text not null unique check (
    length(slug) between 3 and 48
    and slug not glob '*[^a-z0-9-]*'
    and slug not glob '-*'
    and slug not glob '*-'
  ),
  created_by text not null references users (id),
  created_at integer not null default (unixepoch())
) strict;
create index schools_created_by on schools (created_by);

-- A person can create at most 10 schools. D1 runs writes one at a time, so
-- concurrent requests cannot both slip under the limit.
create trigger schools_limit before insert on schools
when (select count(*) from schools where created_by = new.created_by) >= 10
begin
  select raise(abort, 'school_limit');
end;

create table memberships (
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'teacher', 'student')),
  status text not null default 'active' check (status in ('active', 'invited', 'suspended')),
  created_at integer not null default (unixepoch()),
  primary key (school_id, user_id)
) strict, without rowid;
create index memberships_user on memberships (user_id, school_id);

create table audit_log (
  id integer primary key,
  school_id text not null references schools (id) on delete cascade,
  actor_id text references users (id) on delete set null,
  action text not null check (length(action) between 1 and 64),
  target text check (target is null or length(target) <= 200),
  meta text check (meta is null or (json_valid(meta) and length(meta) <= 4000)),
  request_id text check (request_id is null or length(request_id) <= 64),
  created_at integer not null default (unixepoch())
) strict;
create index audit_log_school on audit_log (school_id, id);

-- AI spending: a monthly limit per school, reserved before each model call and
-- settled with the real cost afterwards. Amounts are micro-dollars.

create table ai_budgets (
  school_id text primary key references schools (id) on delete cascade,
  monthly_limit_micros integer not null default 0 check (monthly_limit_micros >= 0),
  updated_at integer not null default (unixepoch())
) strict, without rowid;

create table ai_spend (
  school_id text not null references schools (id) on delete cascade,
  month text not null check (month glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  spent_micros integer not null default 0 check (spent_micros >= 0),
  reserved_micros integer not null default 0 check (reserved_micros >= 0),
  primary key (school_id, month)
) strict, without rowid;

create table ai_usage (
  id integer primary key,
  school_id text not null references schools (id) on delete cascade,
  user_id text references users (id) on delete set null,
  task text not null check (length(task) between 1 and 64),
  model text not null check (length(model) between 1 and 100),
  prompt_version text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_micros integer not null default 0 check (cost_micros >= 0),
  request_id text,
  created_at integer not null default (unixepoch())
) strict;
create index ai_usage_school_created on ai_usage (school_id, created_at);
