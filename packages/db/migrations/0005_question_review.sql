-- Question review: paid reviewers check bank questions one by one, as in the
-- old app. Reviewing is not part of any school, so it uses platform roles:
--
--   reviewer   reviews any bank question, edits the questions they reviewed
--   operator   KiwiTeach staff: everything a reviewer can, plus resolving marks
--
-- Roles are granted by operators (scripts/platform-role.mjs), never by the API.

create table platform_roles (
  user_id text not null references users (id) on delete cascade,
  role text not null check (role in ('reviewer', 'operator')),
  created_at integer not null default (unixepoch()),
  primary key (user_id, role)
) strict, without rowid;

-- One review per question (the old table's rule). Old marks keep their ids.
create table question_review_marks (
  id text primary key check (length(id) = 36),
  question_id text not null unique references question_bank_neet (id) on delete cascade,
  reviewer_id text not null references users (id),
  mark_wrong integer not null default 0 check (mark_wrong in (0, 1)),
  mark_out_of_syllabus integer not null default 0 check (mark_out_of_syllabus in (0, 1)),
  mark_latex_issue integer not null default 0 check (mark_latex_issue in (0, 1)),
  mark_figure_issue integer not null default 0 check (mark_figure_issue in (0, 1)),
  mark_choices_issue integer not null default 0 check (mark_choices_issue in (0, 1)),
  mark_wrong_answer_key integer not null default 0 check (mark_wrong_answer_key in (0, 1)),
  mark_looks_good integer not null default 0 check (mark_looks_good in (0, 1)),
  notes text check (notes is null or length(notes) <= 2000),
  -- Required for new reviews; 8 old ones have none.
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
