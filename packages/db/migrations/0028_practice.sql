-- Student self-practice (migration 0028): a student picks chapters, a
-- difficulty and a count from the banks their school may use, and gets an
-- instant practice set. One row per set; questions and answers as JSON, so a
-- set of up to 50 questions is one row, written at start and once at submit.

create table practice_sessions (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  -- Chapter names, for the history list.
  title text not null check (length(title) between 1 and 200),
  difficulty text check (difficulty is null or difficulty in ('Easy', 'Medium', 'Hard')),
  -- 'instant': right answer shown after each question; 'end': after submitting.
  feedback text not null check (feedback in ('instant', 'end')),
  -- JSON array of question ids, in order.
  question_ids text not null check (length(question_ids) between 2 and 4000),
  question_count integer not null check (question_count between 1 and 50),
  status text not null check (status in ('in_progress', 'submitted')),
  -- JSON object: question id to the chosen option index.
  answers text check (answers is null or length(answers) <= 4000),
  correct_count integer,
  wrong_count integer,
  unattempted_count integer,
  created_at integer not null default (unixepoch()),
  submitted_at integer
) strict;
create index practice_sessions_user on practice_sessions (school_id, user_id, created_at);
