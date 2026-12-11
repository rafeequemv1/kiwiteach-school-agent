-- Teachers' reports on bank questions, and class tests built from the bank.

-- A school reports a question as out of syllabus or with a wrong figure (as in
-- the old app). The school's tests skip questions it reported; KiwiTeach
-- operators see every report and fix or dismiss it.
create table question_flags (
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references question_bank_neet (id) on delete cascade,
  reason text not null check (reason in ('out_of_syllabus', 'incorrect_figure')),
  flagged_by text not null references users (id),
  created_at integer not null default (unixepoch()),
  primary key (school_id, question_id, reason)
) strict, without rowid;
create index question_flags_question on question_flags (question_id);

-- A class test: a named, ordered set of bank questions, owned by a school.
create table class_tests (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  created_by text not null references users (id),
  name text not null check (length(name) between 1 and 200),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index class_tests_school on class_tests (school_id, created_at);

create table class_test_questions (
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references question_bank_neet (id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (test_id, question_id)
) strict, without rowid;
-- "Has this school used this question before?" when picking questions.
create index class_test_questions_school on class_test_questions (school_id, question_id);
