-- Online exams: a school publishes a class test as a timed exam; students join
-- with the exam's code and take it in the browser.
--
-- Built for many students at once: the paper and the answer key live in R2
-- (online-exams/<id>/paper.json and key.json, never publicly served), and each
-- attempt's answers are kept in its own Durable Object while it runs. D1 gets
-- one write when a student starts and one when the attempt is graded.

create table online_exams (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  created_by text not null references users (id),
  -- The class test it was published from; the exam keeps its own copy.
  test_id text references class_tests (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  school_name text not null,
  -- Unguessable: students who know it may read the exam (see guard-rules.ts).
  code text not null unique check (length(code) = 10),
  opens_at integer not null,
  closes_at integer not null check (closes_at > opens_at),
  duration_minutes integer not null check (duration_minutes between 5 and 300),
  marks_correct integer not null check (marks_correct between 1 and 10),
  marks_wrong integer not null check (marks_wrong between 0 and 10),
  shuffle integer not null check (shuffle in (0, 1)),
  -- 'on_submit': each student sees their result when they submit;
  -- 'after_close': results show once the exam window has closed.
  results text not null check (results in ('on_submit', 'after_close')),
  question_count integer not null check (question_count between 1 and 300),
  created_at integer not null default (unixepoch())
) strict;
create index online_exams_school on online_exams (school_id, opens_at);

-- One row per student per exam. Written by the student's own requests and by
-- the attempt's Durable Object, always as that student.
create table exam_attempts (
  exam_id text not null references online_exams (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  -- Name shown to the teacher, taken when the student starts.
  student_name text not null,
  status text not null check (status in ('in_progress', 'submitted')),
  started_at integer not null,
  deadline integer not null,
  submitted_at integer,
  -- 'student' or 'time' (closed by the deadline alarm).
  submitted_by text check (submitted_by in ('student', 'time')),
  score integer,
  correct_count integer,
  wrong_count integer,
  unattempted_count integer,
  -- JSON object: question id to the chosen option index.
  answers text,
  primary key (exam_id, user_id)
) strict, without rowid;
create index exam_attempts_user on exam_attempts (user_id, started_at);
