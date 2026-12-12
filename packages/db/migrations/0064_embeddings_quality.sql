-- Question embeddings and the AI quality check (operators only; no school or
-- person reaches either table).
--
-- An embedding is a float32 vector of the question's text (stem, options,
-- answer), stored as a little-endian blob, for "find similar", near-duplicate
-- finding and the map of a subject. `text_hash` is the hash of the text that
-- was embedded: when a question changes, its row is deleted or no longer
-- matches and the backfill embeds it again. `source` says which bank the id
-- belongs to, so there are no foreign keys on question_id.
create table question_embeddings (
  source text not null check (source in ('bank', 'pyq', 'reference')),
  question_id text not null check (length(question_id) between 1 and 64),
  chapter_id text,
  subject_name text check (subject_name is null or length(subject_name) <= 200),
  model text not null check (length(model) between 1 and 100),
  dims integer not null check (dims between 1 and 4096),
  vector blob not null check (length(vector) = dims * 4),
  text_hash text not null check (length(text_hash) between 1 and 64),
  updated_at integer not null default (unixepoch()),
  primary key (source, question_id)
) strict;
create index question_embeddings_chapter on question_embeddings (source, chapter_id);
create index question_embeddings_subject on question_embeddings (source, subject_name);

-- The quality check: one row per question an AI review looked at (so a run
-- can resume and skip what it already checked), and one per issue it found.
create table question_quality_checks (
  question_id text primary key references question_bank_neet (id) on delete cascade,
  chapter_id text,
  text_hash text not null check (length(text_hash) between 1 and 64),
  issues integer not null default 0 check (issues >= 0),
  checked_by text references users (id) on delete set null,
  checked_at integer not null default (unixepoch())
) strict;
create index question_quality_checks_chapter on question_quality_checks (chapter_id);

create table question_quality_findings (
  id text primary key check (length(id) = 36),
  question_id text not null references question_bank_neet (id) on delete cascade,
  chapter_id text,
  category text not null
    check (category in ('answer', 'ambiguity', 'formatting', 'syllabus', 'other')),
  severity text not null check (severity in ('low', 'medium', 'high')),
  note text not null check (length(note) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'fixed', 'dismissed')),
  created_at integer not null default (unixepoch()),
  resolved_by text references users (id) on delete set null,
  resolved_at integer
) strict;
create index question_quality_findings_chapter on question_quality_findings (chapter_id, status);
create index question_quality_findings_question on question_quality_findings (question_id);
