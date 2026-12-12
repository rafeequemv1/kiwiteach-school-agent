-- Questions the AI writes from a chapter's text (the old app's "forge"):
-- drafted from one or more chapters in the chat or the class test creator,
-- kept as a draft until the teacher saves them as the school's own questions.
--
-- 1. school_questions: a question written from a chapter is marked
--    source 'ai_chapter' with the chapter it came from, and every own
--    question keeps a stem hash so new drafts skip what the school (or the
--    bank) already has. SQLite cannot change a check, so the table is
--    rebuilt. Dropping a table that others reference would cascade, so its
--    one child (class_test_own_questions) is copied aside, dropped and
--    rebuilt too; no rows are lost.
pragma defer_foreign_keys = on;

create table forge_sq_copy as select * from school_questions;
create table forge_ctoq_copy as select * from class_test_own_questions;
drop table class_test_own_questions;
drop table school_questions;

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
  -- manual: a teacher wrote it; ai_file / ai_chapter: the AI drafted it from
  -- a chat file or from a chapter's text, and a teacher saved it.
  source text not null default 'manual' check (source in ('manual', 'ai_file', 'ai_chapter')),
  attachment_id text references ai_attachments (id) on delete set null,
  created_at integer not null default (unixepoch()),
  -- ai_chapter: the bank chapter it was written from (chapters has no foreign keys).
  chapter_id text check (chapter_id is null or length(chapter_id) between 1 and 64),
  stem_hash text check (stem_hash is null or length(stem_hash) <= 40)
) strict;
create index school_questions_school on school_questions (school_id, created_at);
create index school_questions_hash on school_questions (school_id, stem_hash);

insert into school_questions (id, school_id, created_by, question_text, options, correct_index,
    explanation, difficulty, topic_tag, subject_name, chapter_name, source, attachment_id, created_at)
  select id, school_id, created_by, question_text, options, correct_index,
    explanation, difficulty, topic_tag, subject_name, chapter_name, source, attachment_id, created_at
  from forge_sq_copy;

create table class_test_own_questions (
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references school_questions (id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (test_id, question_id)
) strict, without rowid;
create index class_test_own_questions_school on class_test_own_questions (school_id, question_id);

insert into class_test_own_questions (test_id, school_id, question_id, position)
  select test_id, school_id, question_id, position from forge_ctoq_copy;

drop table forge_ctoq_copy;
drop table forge_sq_copy;

-- 2. ai_question_drafts: a draft written from chapters is made in chunks (in
--    the JobRunner Durable Object when it is long), so it has a status, what
--    was asked (`spec`, JSON) and a lease so only one chunk runs at a time.
alter table ai_question_drafts add column kind text not null default 'file'
  check (kind in ('file', 'chapters'));
alter table ai_question_drafts add column status text not null default 'ready'
  check (status in ('generating', 'ready', 'failed'));
alter table ai_question_drafts add column spec text
  check (spec is null or (json_valid(spec) and length(spec) <= 4000));
alter table ai_question_drafts add column error text
  check (error is null or length(error) <= 300);
alter table ai_question_drafts add column attempts integer not null default 0
  check (attempts >= 0);
alter table ai_question_drafts add column lease_until integer not null default 0;
alter table ai_question_drafts add column updated_at integer not null default 0;
