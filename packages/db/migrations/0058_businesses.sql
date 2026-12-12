-- Businesses (the old app's Admin > Business): operators group schools
-- (centres) under the business that runs them. A school is in at most one.
create table businesses (
  id text primary key check (length(id) = 36),
  name text not null unique check (length(name) between 1 and 120),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict;

create table school_businesses (
  school_id text primary key references schools (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  created_at integer not null default (unixepoch())
) strict, without rowid;
create index school_businesses_business on school_businesses (business_id);
