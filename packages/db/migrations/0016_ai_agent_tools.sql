-- The AI chat as an agent (decision 0015): tool steps and approval cards kept
-- with each answer, a rolling summary of long chats, and the record of
-- approved actions, so an approval runs once.

-- What an answer did besides writing text: the tools it ran and the approval
-- cards it showed (JSON, see packages/shared/src/ai-agent.ts).
alter table ai_messages add column meta text
  check (meta is null or (json_valid(meta) and length(meta) <= 16000));

-- A summary of the messages before the last 16 that are sent to the model,
-- and the id of the last message it covers.
alter table ai_chats add column summary text
  check (summary is null or length(summary) <= 4000);
alter table ai_chats add column summary_upto integer;

-- One row per approved action. The key is fixed by the chat turn, the tool and
-- its arguments, so the same card (or a copy of it) cannot run twice.
create table ai_tool_approvals (
  key text primary key check (length(key) = 64),
  chat_id text not null references ai_chats (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  tool text not null check (tool in ('create_class_test', 'publish_online_exam')),
  -- What it made, for the card after a reload (ids and names only).
  result text check (result is null or (json_valid(result) and length(result) <= 2000)),
  created_at integer not null default (unixepoch())
) strict;
create index ai_tool_approvals_chat on ai_tool_approvals (chat_id, user_id);
