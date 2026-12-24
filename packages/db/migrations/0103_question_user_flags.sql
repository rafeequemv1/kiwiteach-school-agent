-- Problems people flag on any question: students in tests and teachers in
-- their bank. One open flag per person and question (flagging again replaces
-- it). Operators read and settle them in Admin > Flags. The older
-- question_flags and question_review_marks tables stay, unused, with their
-- rows. Times are Unix seconds.
create table question_user_flags (
  id text primary key check (length(id) = 36),
  question_id text not null references questions (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  reason text not null check (reason in ('out_of_syllabus', 'wrong_question', 'wrong_options',
    'wrong_answer', 'wrong_figure', 'wrong_explanation', 'other')),
  note text not null default '' check (length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at integer not null default (unixepoch()),
  resolved_at integer,
  resolved_by text references users (id) on delete set null,
  unique (question_id, user_id)
) strict;

create index question_user_flags_status on question_user_flags (status, created_at desc);
create index question_user_flags_user on question_user_flags (user_id);
