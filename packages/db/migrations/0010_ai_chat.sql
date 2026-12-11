-- The teacher AI chat: private conversations, each within a school (the
-- school's AI budget pays for it). Only the teacher who started a chat can
-- read it (see guard-rules.ts).

create table ai_chats (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  -- The chapter the chat is grounded in, if any (question bank chapters.id).
  chapter_id text,
  pinned integer not null default 0 check (pinned in (0, 1)),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

create index ai_chats_user_school on ai_chats (user_id, school_id, updated_at desc);

create table ai_messages (
  id integer primary key,
  chat_id text not null references ai_chats (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 40000),
  model text,
  -- Set when the answer was cut short (stopped, failed or out of time).
  stopped integer not null default 0 check (stopped in (0, 1)),
  created_at integer not null default (unixepoch())
) strict;

create index ai_messages_chat on ai_messages (chat_id, id);
-- Daily allowance: a teacher's own questions in the last day.
create index ai_messages_user_created on ai_messages (user_id, created_at) where role = 'user';

-- Schools start with a small monthly AI allowance (US$5, in micro-dollars)
-- instead of none, so teachers can use the chat straight away.
update ai_budgets set monthly_limit_micros = 5000000 where monthly_limit_micros = 0;
