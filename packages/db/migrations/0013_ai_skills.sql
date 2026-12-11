-- Skills and memory for the teacher AI chat (migration 0013). Both belong to
-- one teacher and follow them into every school; nobody else can read them.

-- A skill is a named set of instructions a teacher can switch on for a chat,
-- e.g. "Lesson plan in our school's format".
create table ai_skills (
  id text primary key check (length(id) = 36),
  user_id text not null references users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  instructions text not null check (length(instructions) between 1 and 4000),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index ai_skills_user on ai_skills (user_id, name);

create trigger ai_skills_limit before insert on ai_skills
when (select count(*) from ai_skills where user_id = new.user_id) >= 30
begin
  select raise(abort, 'skill_limit');
end;

-- A memory is a short fact the assistant keeps in mind in every chat,
-- e.g. "I teach Class 9 and 10 Science (CBSE)".
create table ai_memories (
  id integer primary key,
  user_id text not null references users (id) on delete cascade,
  content text not null check (length(content) between 1 and 300),
  created_at integer not null default (unixepoch())
) strict;
create index ai_memories_user on ai_memories (user_id, id);

create trigger ai_memories_limit before insert on ai_memories
when (select count(*) from ai_memories where user_id = new.user_id) >= 30
begin
  select raise(abort, 'memory_limit');
end;

-- The skill a chat uses, if any. A deleted skill leaves its chats plain.
alter table ai_chats add column skill_id text references ai_skills (id) on delete set null;
