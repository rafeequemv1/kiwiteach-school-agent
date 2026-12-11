-- Students: a school's classes and roster, online exams assigned to classes,
-- and per-subject results for reports.

-- A class within a school ("12 A", "NEET batch 2027"). Students join with its
-- code, which is unguessable (see guard-rules.ts).
create table school_classes (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  join_code text not null unique check (length(join_code) = 10),
  created_at integer not null default (unixepoch()),
  unique (school_id, name)
) strict;

-- The roster: everyone a school teaches, with or without a KiwiTeach account.
-- user_id links a roster entry to the account that joined with a class code
-- (or that signed in with the email a teacher entered).
create table school_students (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  class_id text references school_classes (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  roll_number text check (roll_number is null or length(roll_number) between 1 and 40),
  email text check (email is null or length(email) between 3 and 320),
  phone text check (phone is null or length(phone) between 3 and 30),
  user_id text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create unique index school_students_roll on school_students (school_id, roll_number)
  where roll_number is not null;
create unique index school_students_account on school_students (school_id, user_id)
  where user_id is not null;
create index school_students_class on school_students (school_id, class_id, name);
create index school_students_user on school_students (user_id);
create index school_students_email on school_students (school_id, email);

-- Classes an online exam is set for: their students see it without a code.
create table exam_classes (
  exam_id text not null references online_exams (id) on delete cascade,
  class_id text not null references school_classes (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  primary key (exam_id, class_id)
) strict, without rowid;
create index exam_classes_class on exam_classes (class_id);

-- JSON: subject name to { correct, wrong, unattempted }, filled when graded.
alter table exam_attempts add column breakdown text;
