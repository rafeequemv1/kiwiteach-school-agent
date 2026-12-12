-- Results of printed class tests from their OMR sheets (decision 0020).

-- How a test's sheets are marked, and the class whose roll numbers they match.
create table paper_result_settings (
  test_id text primary key references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  class_id text references school_classes (id) on delete set null,
  marks_correct real not null check (marks_correct between -20 and 20),
  marks_wrong real not null check (marks_wrong between -20 and 20),
  marks_blank real not null check (marks_blank between -20 and 20),
  updated_at integer not null default (unixepoch())
) strict;
create index paper_result_settings_school on paper_result_settings (school_id);

-- One filled sheet: the roll number and set read from it, one character per
-- printed question (A to D, '-' blank, '*' two or more marks), and its grade.
-- student_id is null until the roll number is matched to the roster.
create table paper_results (
  id text primary key check (length(id) = 36),
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  student_id text references school_students (id) on delete set null,
  roll_number text not null check (length(roll_number) between 1 and 40),
  set_code text check (set_code is null or set_code in ('A', 'B', 'C', 'D')),
  answers text not null check (length(answers) <= 300 and answers not glob '*[^-*ABCD]*'),
  source text not null check (source in ('csv', 'scan', 'manual')),
  score real not null,
  max_score real not null check (max_score >= 0),
  correct_count integer not null check (correct_count >= 0),
  wrong_count integer not null check (wrong_count >= 0),
  blank_count integer not null check (blank_count >= 0),
  multi_count integer not null check (multi_count >= 0),
  -- Subject name to { correct, wrong, unattempted }, as exam_attempts.breakdown.
  breakdown text not null check (json_valid(breakdown) and length(breakdown) <= 20000),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create unique index paper_results_student on paper_results (test_id, student_id)
  where student_id is not null;
create index paper_results_test on paper_results (school_id, test_id);
create index paper_results_by_student on paper_results (school_id, student_id);
