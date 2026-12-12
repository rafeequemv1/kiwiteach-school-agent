-- Operator overrides for the AI chat prompt's sections and each skill's
-- instructions (decision 0021). Every edit is a row: at most one draft and
-- one published row per section; older ones are archived, never deleted.
-- The fixed safety rules stay in code and are appended after each section.
create table prompt_versions (
  id integer primary key,
  key text not null check (length(key) between 1 and 40 and key glob '[a-z]*'),
  version integer not null check (version >= 1),
  body text not null check (length(body) between 1 and 4000),
  status text not null check (status in ('draft', 'published', 'archived')),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  published_at integer,
  unique (key, version)
) strict;
create unique index prompt_versions_one_draft on prompt_versions (key) where status = 'draft';
create unique index prompt_versions_one_published on prompt_versions (key)
  where status = 'published';
