-- Syllabus exclusions and report notes (migration 0029).

-- Chapters or topics a school leaves out of question selection, for the whole
-- school (class_id null) or one class. topic null means the whole chapter;
-- otherwise it matches question_bank_neet.topic_tag in that chapter.
-- chapter_id points at licensed content, which is reloaded from outside, so
-- it has no foreign key.
create table syllabus_exclusions (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  class_id text references school_classes (id) on delete cascade,
  chapter_id text not null check (length(chapter_id) between 1 and 64),
  topic text check (topic is null or length(topic) between 1 and 200),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict;
create unique index syllabus_exclusions_one on syllabus_exclusions
  (school_id, coalesce(class_id, ''), chapter_id, coalesce(topic, ''));

create trigger syllabus_exclusions_limit before insert on syllabus_exclusions
when (select count(*) from syllabus_exclusions where school_id = new.school_id) >= 2000
begin
  select raise(abort, 'exclusion_limit');
end;

-- A teacher's note on a student's report card, for parents. One per student.
create table report_notes (
  school_id text not null references schools (id) on delete cascade,
  student_id text not null references school_students (id) on delete cascade,
  body text not null check (length(body) <= 4000),
  updated_by text references users (id) on delete set null,
  updated_at integer not null default (unixepoch()),
  primary key (school_id, student_id)
) strict, without rowid;
