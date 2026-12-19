-- The concept map of each chapter (decision 0016 content tools): every testable
-- concept of the NCERT chapter, in order, with its section and how often the exam
-- asks it (weight 1-3). Bank questions name their concept in meta.concept (the code).
-- Kept per chapter, so each collection (NEET, IISER, ...) has its own map.
create table chapter_concepts (
  id text primary key check (length(id) = 36),
  chapter_id text not null references chapters (id) on delete cascade,
  code text not null check (length(code) between 1 and 20),
  section text check (section is null or length(section) <= 200),
  concept text not null check (length(concept) between 1 and 500),
  kind text check (kind is null or length(kind) <= 30),
  weight integer not null default 1 check (weight between 1 and 3),
  position integer not null check (position >= 0),
  -- Left out of the map on purpose (not in the syllabus, figure only, ...), with why.
  skipped integer not null default 0 check (skipped in (0, 1)),
  note text check (note is null or length(note) <= 500),
  created_at integer not null default (unixepoch()),
  unique (chapter_id, code)
) strict;
create index chapter_concepts_chapter on chapter_concepts (chapter_id, position);
