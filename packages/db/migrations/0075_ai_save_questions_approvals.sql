-- The AI chat can save questions it drafted from an attached file as the
-- school's own questions and a class test, after the teacher approves the
-- card, so the approvals table allows that tool. SQLite cannot change a
-- check, so the table is rebuilt; its rows are kept.
create table ai_tool_approvals_next (
  key text primary key check (length(key) = 64),
  chat_id text not null references ai_chats (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  tool text not null check (
    tool in (
      'create_class_test', 'publish_online_exam', 'schedule_class_test', 'mcp_call',
      'unschedule_class_test', 'edit_class_test', 'delete_class_test',
      'reschedule_online_exam', 'cancel_online_exam', 'set_exam_results',
      'create_class', 'add_students', 'report_question', 'save_questions_as_test'
    )
  ),
  -- What it made, for the card after a reload (ids, names, a short result).
  result text check (result is null or (json_valid(result) and length(result) <= 2000)),
  created_at integer not null default (unixepoch())
) strict;

insert into ai_tool_approvals_next (key, chat_id, school_id, user_id, tool, result, created_at)
  select key, chat_id, school_id, user_id, tool, result, created_at from ai_tool_approvals;

drop table ai_tool_approvals;
alter table ai_tool_approvals_next rename to ai_tool_approvals;
create index ai_tool_approvals_chat on ai_tool_approvals (chat_id, user_id);
