-- Every test a signed-in person takes on the site or in the app: past papers,
-- full mocks, chapter and subject tests. A row is added when the test opens
-- and filled in when it is submitted, so tests left halfway show too.
-- Operators read it in Admin > Test history. Times are Unix seconds.
create table test_attempts (
  id text primary key check (length(id) = 36),
  user_id text not null references users (id) on delete cascade,
  -- 'pyq': a past paper; 'mock': a full mock; 'test': a chapter or subject test.
  kind text not null check (kind in ('pyq', 'mock', 'test')),
  -- The exam's slug (exams.slug), or the mock collection's for older mocks.
  exam text not null check (length(exam) between 2 and 40),
  -- The year of a past paper, or the slug or id of a mock or test.
  test_key text not null check (length(test_key) between 1 and 80),
  title text not null check (length(title) between 1 and 200),
  question_count integer not null check (question_count between 1 and 500),
  correct_count integer check (correct_count is null or correct_count >= 0),
  wrong_count integer check (wrong_count is null or wrong_count >= 0),
  score real,
  max_score real,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  started_at integer not null default (unixepoch()),
  -- Null while the test is open, or when it was left without submitting.
  submitted_at integer
) strict;

create index test_attempts_started on test_attempts (started_at desc);
create index test_attempts_user on test_attempts (user_id, started_at desc);
create index test_attempts_exam on test_attempts (exam, started_at desc);
-- Admin > Users > AI chats lists everyone's chats, newest first.
create index ai_chats_updated on ai_chats (updated_at desc);
