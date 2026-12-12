-- Files in the teacher AI chat, and the school's own questions.
--
-- A file a teacher attaches to a chat question: kept in R2 (FILES, under
-- ai-files/<school>/) with the text read from it once, capped, so later
-- questions in the chat can use it again. Private to the teacher, like their
-- chats (see guard-rules.ts); routes also pin the school.
create table ai_attachments (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 200),
  content_type text not null check (length(content_type) between 1 and 100),
  size_bytes integer not null check (size_bytes between 1 and 15728640),
  file_key text not null check (length(file_key) between 1 and 300),
  text text not null default '' check (length(text) <= 60000),
  status text not null default 'ready' check (status in ('ready', 'failed')),
  error text check (error is null or length(error) <= 500),
  created_at integer not null default (unixepoch())
) strict;
create index ai_attachments_user on ai_attachments (user_id, school_id, created_at);
create index ai_attachments_school on ai_attachments (school_id, created_at);

-- Questions the chat drafted from a file, before the teacher saves them.
-- `questions` is a JSON array of { text, options, correctIndex, difficulty,
-- explanation }. Private to the teacher.
create table ai_question_drafts (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  chat_id text check (chat_id is null or length(chat_id) = 36),
  attachment_id text references ai_attachments (id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  questions text not null check (json_valid(questions) and length(questions) <= 200000),
  created_at integer not null default (unixepoch())
) strict;
create index ai_question_drafts_user on ai_question_drafts (user_id, school_id, created_at);

-- A school's own questions: written by its teachers (here, saved from a chat
-- draft), never shared with other schools or the bank. Same shape as a bank
-- multiple-choice question.
create table school_questions (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  created_by text references users (id) on delete set null,
  question_text text not null check (length(question_text) between 1 and 20000),
  options text not null check (json_valid(options) and length(options) <= 40000),
  correct_index integer check (correct_index is null or correct_index between 0 and 5),
  explanation text check (explanation is null or length(explanation) <= 20000),
  difficulty text check (difficulty is null or difficulty in ('Easy', 'Medium', 'Hard')),
  topic_tag text check (topic_tag is null or length(topic_tag) <= 200),
  subject_name text check (subject_name is null or length(subject_name) <= 200),
  chapter_name text check (chapter_name is null or length(chapter_name) <= 200),
  source text not null default 'manual' check (source in ('manual', 'ai_file')),
  attachment_id text references ai_attachments (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict;
create index school_questions_school on school_questions (school_id, created_at);

-- A class test's own questions, beside its bank questions
-- (class_test_questions); positions share one order across both tables.
create table class_test_own_questions (
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references school_questions (id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (test_id, question_id)
) strict, without rowid;
create index class_test_own_questions_school on class_test_own_questions (school_id, question_id);
