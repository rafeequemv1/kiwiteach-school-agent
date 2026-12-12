-- Generation prompt sets (decision 0024), like the old kb_prompt_sets: named
-- sets of prompt sections (style, difficulty, distractors, explanation,
-- LaTeX, study notes) used by AI question generation and AI study notes. A
-- set may belong to one collection or to all (kb_id null). Sections are
-- versioned like the chat prompts (migration 0051): at most one draft and one
-- published version per set; older ones are archived, never deleted. The
-- output-format rules stay in code.
create table kb_prompt_sets (
  id text primary key check (length(id) = 36),
  kb_id text references knowledge_bases (id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index kb_prompt_sets_kb on kb_prompt_sets (kb_id, name);

create table kb_prompt_versions (
  id integer primary key,
  set_id text not null references kb_prompt_sets (id) on delete cascade,
  version integer not null check (version >= 1),
  -- JSON object: section key -> text; missing sections use the built-in text.
  prompts text not null check (json_valid(prompts) and json_type(prompts) = 'object'
    and length(prompts) <= 30000),
  status text not null check (status in ('draft', 'published', 'archived')),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  published_at integer,
  unique (set_id, version)
) strict;
create unique index kb_prompt_versions_one_draft on kb_prompt_versions (set_id)
  where status = 'draft';
create unique index kb_prompt_versions_one_published on kb_prompt_versions (set_id)
  where status = 'published';
