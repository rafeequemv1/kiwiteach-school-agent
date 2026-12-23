-- What people tell us when they join: the exam and year a student prepares for,
-- or the classes and subjects a teacher teaches. No row = not asked yet;
-- skipped = 1 = they chose "Skip for now". Student or teacher stays in users.account_type.
create table user_onboarding (
  user_id text primary key references users (id) on delete cascade,
  -- JSON arrays of the ids in packages/shared/src/onboarding.ts.
  exams text not null default '[]' check (json_valid(exams) and length(exams) <= 200),
  target_year integer check (target_year is null or target_year between 2026 and 2100),
  classes text not null default '[]' check (json_valid(classes) and length(classes) <= 200),
  subjects text not null default '[]' check (json_valid(subjects) and length(subjects) <= 200),
  skipped integer not null default 0 check (skipped in (0, 1)),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict, without rowid;
