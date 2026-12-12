-- Business owners (the old app's business org): operators name the people who
-- run a business (Admin > Business). An owner sees the business's schools,
-- their combined people and AI usage, can join one as an admin and invite
-- staff to several at once. Only operators write this table.
create table business_owners (
  business_id text not null references businesses (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  primary key (business_id, user_id)
) strict, without rowid;

create index business_owners_user on business_owners (user_id);
