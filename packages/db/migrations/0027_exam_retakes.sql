-- Online exams: retakes and integrity (migration 0027).
--
-- A teacher may allow up to max_attempts tries. Each try is its own row
-- (attempt_no 1, 2, ...) and its own Durable Object. Rows written before this
-- migration become attempt 1, which keeps the object name they already have.
--
-- Integrity: the exam can ask for fullscreen, and the browser counts leaving
-- fullscreen, switching tabs or windows, and copy/paste. Counters travel with
-- autosaves to the attempt object and reach D1 once, with the result.
-- violation_limit, when set, hands the attempt in after that many events.

alter table online_exams add column max_attempts integer not null default 1
  check (max_attempts between 1 and 10);
alter table online_exams add column require_fullscreen integer not null default 0
  check (require_fullscreen in (0, 1));
alter table online_exams add column violation_limit integer
  check (violation_limit is null or violation_limit between 1 and 50);

-- The primary key gains attempt_no, so the table is rebuilt; every existing
-- row is copied as attempt 1. Nothing references exam_attempts.
create table exam_attempts_v2 (
  exam_id text not null references online_exams (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  attempt_no integer not null default 1 check (attempt_no between 1 and 10),
  school_id text not null references schools (id) on delete cascade,
  student_name text not null,
  status text not null check (status in ('in_progress', 'submitted')),
  started_at integer not null,
  deadline integer not null,
  submitted_at integer,
  -- 'integrity': handed in by the attempt object after too many violations.
  submitted_by text check (submitted_by in ('student', 'time', 'integrity')),
  score integer,
  correct_count integer,
  wrong_count integer,
  unattempted_count integer,
  answers text,
  breakdown text,
  fullscreen_exits integer check (fullscreen_exits is null or fullscreen_exits >= 0),
  tab_switches integer check (tab_switches is null or tab_switches >= 0),
  clipboard_events integer check (clipboard_events is null or clipboard_events >= 0),
  primary key (exam_id, user_id, attempt_no)
) strict, without rowid;

insert into exam_attempts_v2 (
  exam_id, user_id, attempt_no, school_id, student_name, status, started_at, deadline,
  submitted_at, submitted_by, score, correct_count, wrong_count, unattempted_count, answers,
  breakdown
)
select
  exam_id, user_id, 1, school_id, student_name, status, started_at, deadline,
  submitted_at, submitted_by, score, correct_count, wrong_count, unattempted_count, answers,
  breakdown
from exam_attempts;

drop table exam_attempts;
alter table exam_attempts_v2 rename to exam_attempts;
create index exam_attempts_user on exam_attempts (user_id, started_at);
