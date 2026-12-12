-- People & access (Admin > Users, Roles & permissions).
--
-- Suspended accounts: their sessions end when suspended, and the sign-in code
-- refuses them (and any session that survived) until an operator lifts it.
create table user_suspensions (
  user_id text primary key references users (id) on delete cascade,
  reason text check (reason is null or length(reason) between 1 and 300),
  suspended_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict, without rowid;

-- Custom roles operators define on top of the built-in school roles (which
-- stay in code, packages/shared/src/roles.ts). A person given a custom role
-- holds its granted permissions in every school they are an active member of,
-- in addition to what their school role allows.
create table custom_roles (
  id text primary key check (length(id) = 36),
  name text not null unique check (length(name) between 1 and 60),
  description text check (description is null or length(description) <= 300),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

create table custom_role_grants (
  role_id text not null references custom_roles (id) on delete cascade,
  permission text not null check (length(permission) between 1 and 64),
  primary key (role_id, permission)
) strict, without rowid;

-- At most one custom role per account.
create table user_custom_roles (
  user_id text primary key references users (id) on delete cascade,
  role_id text not null references custom_roles (id) on delete cascade,
  assigned_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict, without rowid;
create index user_custom_roles_role on user_custom_roles (role_id);
