-- Reference questions (decision 0023): the operators' bank of source-paper
-- questions, imported from Mathpix exports and paper HTML, tagged by exam,
-- year and chapter. Only operators reach it. "Promote" copies one into
-- question_bank_neet as an unreviewed question (source 'reference:<id>') and
-- remembers which.
create table reference_questions (
  id text primary key check (length(id) = 36),
  kb_id text references knowledge_bases (id) on delete set null,
  chapter_id text references chapters (id) on delete set null,
  question_text text not null check (length(question_text) between 1 and 20000),
  options text not null default '[]' check (json_valid(options) and json_type(options) = 'array'),
  correct_index integer check (correct_index is null or correct_index between 0 and 5),
  explanation text check (explanation is null or length(explanation) <= 20000),
  question_type text not null default 'mcq'
    check (question_type in ('mcq', 'assertion', 'statements', 'matching')),
  difficulty text check (difficulty is null or difficulty in ('Easy', 'Medium', 'Hard')),
  subject_name text check (subject_name is null or length(subject_name) <= 80),
  chapter_name text check (chapter_name is null or length(chapter_name) <= 200),
  topic_tag text check (topic_tag is null or length(topic_tag) <= 200),
  exam text check (exam is null or length(exam) between 1 and 80),
  year integer check (year is null or year between 1980 and 2100),
  paper_code text check (paper_code is null or length(paper_code) <= 40),
  source_number text check (source_number is null or length(source_number) <= 20),
  source_name text check (source_name is null or length(source_name) <= 200),
  import_format text not null check (import_format in ('mathpix-html', 'markdown', 'paper-html', 'text', 'draft', 'archive')),
  image_url text check (image_url is null or (length(image_url) <= 2000 and image_url like 'https://%')),
  stem_hash text not null check (length(stem_hash) between 1 and 20),
  promoted_question_id text references question_bank_neet (id) on delete set null,
  promoted_at integer,
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index reference_questions_exam on reference_questions (exam, year, created_at);
create index reference_questions_chapter on reference_questions (chapter_id);
create index reference_questions_hash on reference_questions (stem_hash);
