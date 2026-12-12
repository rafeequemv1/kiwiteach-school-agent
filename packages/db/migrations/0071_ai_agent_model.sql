-- The School Agent's tool loop gets its own model choice ('agent'), separate
-- from the model that streams teaching answers ('chat'). SQLite cannot change
-- a check, so the table is rebuilt; its rows are kept.
create table platform_ai_settings_next (
  slot text primary key check (slot in ('chat', 'agent', 'assist')),
  model text not null check (length(model) between 1 and 100),
  updated_by text references users (id) on delete set null,
  updated_at integer not null default (unixepoch())
) strict, without rowid;

insert into platform_ai_settings_next (slot, model, updated_by, updated_at)
  select slot, model, updated_by, updated_at from platform_ai_settings;

drop table platform_ai_settings;
alter table platform_ai_settings_next rename to platform_ai_settings;
