-- Written class tests: a standalone short and long answer paper, as the AI
-- chat's descriptive paper makes it, saved as a class test.
--
-- A class test is a multiple-choice paper from the bank and the school's own
-- questions (class_test_questions, class_test_own_questions), or, new here,
-- a written paper whose questions belong to the test alone: no options, each
-- with its marks, its section (A, B, ...) and a marking scheme. Written
-- questions are not in the bank or the school's question library and are
-- never offered to another test. Existing tests stay multiple choice.

alter table class_tests add column paper_kind text not null default 'mcq'
  check (paper_kind in ('mcq', 'written'));
-- The subject printed in a written paper's header ("Science").
alter table class_tests add column subject text
  check (subject is null or length(subject) <= 200);

create table class_test_written_questions (
  id text primary key check (length(id) = 36),
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  position integer not null check (position >= 0),
  -- The section heading it prints under ("Section A: Short answer"), if any.
  section text check (section is null or length(section) <= 200),
  question_text text not null check (length(question_text) between 1 and 20000),
  marks real check (marks is null or (marks > 0 and marks <= 100)),
  -- The marking scheme: the points marks are given for.
  answer text check (answer is null or length(answer) <= 20000),
  created_at integer not null default (unixepoch())
) strict;
create index class_test_written_questions_test
  on class_test_written_questions (school_id, test_id, position);
