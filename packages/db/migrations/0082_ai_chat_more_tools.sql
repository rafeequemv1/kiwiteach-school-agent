-- The AI chat gains the old School Agent's remaining tools: class test
-- folders, copying a test, its status, classes and question order, and
-- saving a note to the teacher's AI memory. Each runs only after the teacher
-- approves its card, so the approvals table allows them. SQLite cannot change
-- a check, so the table is rebuilt; its rows are kept. The list also keeps
-- save_questions_as_test (the chat saving questions drafted from a file).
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
      'create_class', 'add_students', 'report_question', 'save_questions_as_test',
      'create_test_folder', 'move_tests_to_folder', 'duplicate_class_test',
      'set_test_status', 'assign_test_classes', 'reorder_test_questions', 'remember_note'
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
