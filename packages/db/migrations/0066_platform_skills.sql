-- Platform skills for the AI chat (migration 0066): KiwiTeach operators write
-- them once in Admin, and any teacher can install one. Installing copies it
-- into the teacher's own ai_skills, which remembers where it came from, so
-- the teacher can edit their copy and the catalog shows it as installed.
--
-- tools is a JSON array of the chat's tool names the skill leans on;
-- status 'enabled' skills are listed for every teacher, 'disabled' only in Admin.
create table platform_skills (
  id text primary key check (length(id) = 36),
  name text not null unique check (length(name) between 1 and 60),
  description text not null default '' check (length(description) <= 300),
  instructions text not null check (length(instructions) between 1 and 4000),
  tools text not null default '[]' check (json_valid(tools) and json_type(tools) = 'array'),
  status text not null default 'enabled' check (status in ('enabled', 'disabled')),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

alter table ai_skills add column platform_skill_id text
  references platform_skills (id) on delete set null;
