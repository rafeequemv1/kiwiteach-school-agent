-- The old bank goes (decision 0028, phase 2). 0096 emptied every table that
-- pointed at it; here those tables are rebuilt so their question column
-- references questions (id), with the same columns, checks and indexes, and
-- question_bank_neet is dropped. Table names do not change, so the tenant
-- guard's rules for them stay as they are. SQLite cannot change a foreign
-- key in place: each table is copied aside, dropped, made again and refilled
-- (0096 left them empty, except reference_questions, whose links it cleared).
pragma defer_foreign_keys = on;

-- Reviewers' marks: one per question.
create table question_review_marks_copy as select * from question_review_marks;
drop table question_review_marks;
create table question_review_marks (
  id text primary key check (length(id) = 36),
  question_id text not null unique references questions (id) on delete cascade,
  reviewer_id text not null references users (id),
  mark_wrong integer not null default 0 check (mark_wrong in (0, 1)),
  mark_out_of_syllabus integer not null default 0 check (mark_out_of_syllabus in (0, 1)),
  mark_latex_issue integer not null default 0 check (mark_latex_issue in (0, 1)),
  mark_figure_issue integer not null default 0 check (mark_figure_issue in (0, 1)),
  mark_choices_issue integer not null default 0 check (mark_choices_issue in (0, 1)),
  mark_wrong_answer_key integer not null default 0 check (mark_wrong_answer_key in (0, 1)),
  mark_looks_good integer not null default 0 check (mark_looks_good in (0, 1)),
  notes text check (notes is null or length(notes) <= 2000),
  quality_rating integer check (quality_rating is null or quality_rating between 1 and 5),
  difficulty text check (difficulty is null or difficulty in ('Easy', 'Medium', 'Hard')),
  review_started_at integer,
  review_duration_ms integer check (review_duration_ms is null or review_duration_ms >= 0),
  admin_status text not null default 'open' check (admin_status in ('open', 'approved', 'dismissed')),
  admin_reviewed_at integer,
  admin_reviewed_by text references users (id),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index question_review_marks_reviewer on question_review_marks (reviewer_id, created_at);
create index question_review_marks_status on question_review_marks (admin_status, created_at);
insert into question_review_marks select * from question_review_marks_copy
  where question_id in (select id from questions);
drop table question_review_marks_copy;

-- Schools' reports on questions.
create table question_flags_copy as select * from question_flags;
drop table question_flags;
create table question_flags (
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references questions (id) on delete cascade,
  reason text not null check (reason in ('out_of_syllabus', 'incorrect_figure')),
  flagged_by text not null references users (id),
  created_at integer not null default (unixepoch()),
  primary key (school_id, question_id, reason)
) strict, without rowid;
create index question_flags_question on question_flags (question_id);
insert into question_flags select * from question_flags_copy
  where question_id in (select id from questions);
drop table question_flags_copy;

-- A class test's questions.
create table class_test_questions_copy as select * from class_test_questions;
drop table class_test_questions;
create table class_test_questions (
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references questions (id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (test_id, question_id)
) strict, without rowid;
create index class_test_questions_school on class_test_questions (school_id, question_id);
insert into class_test_questions select * from class_test_questions_copy
  where question_id in (select id from questions);
drop table class_test_questions_copy;

-- Which questions a school used.
create table question_usage_copy as select * from question_usage;
drop table question_usage;
create table question_usage (
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references questions (id) on delete cascade,
  kind text not null check (kind in ('class_test', 'online_exam', 'paper')),
  source_id text not null check (length(source_id) between 1 and 64),
  used_at integer not null default (unixepoch()),
  primary key (school_id, question_id, kind, source_id)
) strict, without rowid;
create index question_usage_recent on question_usage (school_id, used_at);
insert into question_usage select * from question_usage_copy
  where question_id in (select id from questions);
drop table question_usage_copy;

-- What the AI enrichment changed, per question.
create table question_enrich_log_copy as select * from question_enrich_log;
drop table question_enrich_log;
create table question_enrich_log (
  id text primary key check (length(id) = 36),
  job_id text not null check (length(job_id) between 1 and 100),
  run_id text not null check (length(run_id) = 36),
  question_id text not null references questions (id) on delete cascade,
  field text not null
    check (field in ('difficulty', 'topic', 'answer', 'explanation', 'rating', 'time', 'none')),
  value text check (value is null or length(value) <= 20000),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict;
create index question_enrich_log_run on question_enrich_log (run_id, question_id);
create index question_enrich_log_job on question_enrich_log (job_id, created_at);
insert into question_enrich_log select * from question_enrich_log_copy
  where question_id in (select id from questions);
drop table question_enrich_log_copy;

-- Operators' source-paper bank: a promoted reference question now becomes a
-- question of the store.
create table reference_questions_copy as select * from reference_questions;
drop table reference_questions;
create table reference_questions (
  id text primary key check (length(id) = 36),
  kb_id text references knowledge_bases (id) on delete set null,
  chapter_id text references chapters (id) on delete set null,
  question_text text not null check (length(question_text) between 1 and 20000),
  options text not null default '[]' check (json_valid(options) and json_type(options) = 'array'),
  correct_index integer check (correct_index is null or correct_index between 0 and 5),
  explanation text check (explanation is null or length(explanation) <= 20000),
  question_type text not null default 'mcq'
    check (question_type in ('mcq', 'assertion', 'statements', 'matching')),
  difficulty text check (difficulty is null or difficulty in ('Easy', 'Medium', 'Hard')),
  subject_name text check (subject_name is null or length(subject_name) <= 80),
  chapter_name text check (chapter_name is null or length(chapter_name) <= 200),
  topic_tag text check (topic_tag is null or length(topic_tag) <= 200),
  exam text check (exam is null or length(exam) between 1 and 80),
  year integer check (year is null or year between 1980 and 2100),
  paper_code text check (paper_code is null or length(paper_code) <= 40),
  source_number text check (source_number is null or length(source_number) <= 20),
  source_name text check (source_name is null or length(source_name) <= 200),
  import_format text not null check (import_format in ('mathpix-html', 'markdown', 'paper-html', 'text', 'draft', 'archive')),
  image_url text check (image_url is null or (length(image_url) <= 2000 and image_url like 'https://%')),
  stem_hash text not null check (length(stem_hash) between 1 and 20),
  promoted_question_id text references questions (id) on delete set null,
  promoted_at integer,
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index reference_questions_exam on reference_questions (exam, year, created_at);
create index reference_questions_chapter on reference_questions (chapter_id);
create index reference_questions_hash on reference_questions (stem_hash);
insert into reference_questions
  select id, kb_id, chapter_id, question_text, options, correct_index, explanation,
    question_type, difficulty, subject_name, chapter_name, topic_tag, exam, year, paper_code,
    source_number, source_name, import_format, image_url, stem_hash,
    case when promoted_question_id in (select id from questions) then promoted_question_id end,
    promoted_at, created_by, created_at, updated_at
  from reference_questions_copy;
drop table reference_questions_copy;

-- The old bank and its indexes.
drop table if exists question_bank_neet;
