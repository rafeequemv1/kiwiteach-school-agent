-- Content tools (decision 0016): the topics of each chapter, kept by
-- operators in the syllabus admin, in their order. Questions keep naming
-- their topic in question_bank_neet.topic_tag, as in the old app.

create table chapter_topics (
  id text primary key check (length(id) = 36),
  chapter_id text not null references chapters (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  position integer not null check (position >= 0),
  created_at integer not null default (unixepoch()),
  unique (chapter_id, name)
) strict;
create index chapter_topics_chapter on chapter_topics (chapter_id, position);
