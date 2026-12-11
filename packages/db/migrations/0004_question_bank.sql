-- The question bank, per school. Questions belong to collections (the old
-- app's knowledge bases: NEET, IISER, ...). Catalog collections are open to
-- every school; any other collection needs a grant, as it did in the old app,
-- where the licensed NEET set was given to each customer by hand.
--
-- Grants are made by operators (scripts or SQL), never through the API: the
-- tenant guard treats these tables as read-only.

create table question_bank_grants (
  school_id text not null references schools (id) on delete cascade,
  kb_id text not null references knowledge_bases (id) on delete cascade,
  created_at integer not null default (unixepoch()),
  primary key (school_id, kb_id)
) strict, without rowid;

create view school_question_banks as
  select school_id, kb_id from question_bank_grants
  union
  select s.id as school_id, k.id as kb_id
  from schools s join knowledge_bases k on k.is_catalog = 1;

create index chapters_kb on chapters (kb_id, class_name, subject_name);
create index question_bank_neet_chapter_page on question_bank_neet (chapter_id, created_at, id);
drop index question_bank_neet_chapter;
