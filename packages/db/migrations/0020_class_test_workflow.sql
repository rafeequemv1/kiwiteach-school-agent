-- Class tests, as the old app's test explorer had them: folders, a status
-- (draft, ready, scheduled, done), a scheduled date and the classes a test is
-- for.

-- A school's folders for class tests. Folders nest (parent_id); deleting a
-- folder deletes the folders inside it and moves its tests back to the top.
create table class_test_folders (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  parent_id text references class_test_folders (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  created_by text not null references users (id),
  created_at integer not null default (unixepoch())
) strict;
create index class_test_folders_school on class_test_folders (school_id, parent_id);

alter table class_tests add column folder_id text
  references class_test_folders (id) on delete set null;
alter table class_tests add column status text not null default 'ready'
  check (status in ('draft', 'ready', 'scheduled', 'done'));
-- The day the test is written, YYYY-MM-DD (the school's own calendar day).
alter table class_tests add column scheduled_on text
  check (scheduled_on is null or (length(scheduled_on) = 10 and date(scheduled_on) = scheduled_on));
create index class_tests_folder on class_tests (school_id, folder_id);

-- The classes a class test is set for.
create table class_test_classes (
  test_id text not null references class_tests (id) on delete cascade,
  class_id text not null references school_classes (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  primary key (test_id, class_id)
) strict, without rowid;
create index class_test_classes_class on class_test_classes (school_id, class_id);
