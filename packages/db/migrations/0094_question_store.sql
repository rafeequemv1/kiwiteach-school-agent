-- One question store for every exam and every source (decision 0028).
--
--   questions        the only home of question content: stem, options, answer,
--                    explanation, images (R2 keys), subject/chapter/topic,
--                    source (pyq, kiwiteach, ai, reference, import) and status
--   exams            NEET, JEE Main, JEE Advanced, IISER IAT, CUET UG, ...
--   question_exams   which exams a question serves (one question, many exams)
--   question_tags    free-form and concept tags, one row each
--   exam_papers      one row per real paper (exam, year, session, paper code)
--   paper_questions  a paper's numbered questions: a PYQ is a question that
--                    appears in a paper; a re-exam can reuse the same question
--   questions_fts    full-text search over the readable text (FTS5)
--
-- Text is content format 'latex': plain text or Markdown with maths in $...$ /
-- $$...$$ and chemistry in \ce{...}, rendered by packages/questions (KaTeX).
-- Times are Unix seconds; ids are random UUIDs. Every statement can run twice (the migration test
-- runs it again over fake old rows). The 132 NEET 2012 rows of
-- pyq_questions_neet are copied here; 0095 drops that table.

create table if not exists exams (
  id text primary key check (length(id) = 36),
  slug text not null unique
    check (length(slug) between 2 and 40 and slug not glob '*[^a-z0-9-]*'),
  name text not null check (length(name) between 1 and 80),
  conducting_body text check (conducting_body is null or length(conducting_body) <= 120),
  -- The collection whose chapters are this exam's syllabus.
  kb_id text references knowledge_bases (id) on delete set null,
  sort_order integer not null default 0,
  created_at integer not null default (unixepoch())
) strict;

create table if not exists exam_papers (
  id text primary key check (length(id) = 36),
  exam_id text not null references exams (id) on delete restrict,
  year integer not null check (year between 1900 and 2100),
  -- 'main', 're-exam', 'phase-1', 'shift-2', ...; '' never: unique needs a value.
  session text not null default 'main'
    check (length(session) between 1 and 40 and session not glob '*[^a-z0-9-]*'),
  -- The set or booklet code; '' when the paper has one version.
  paper_code text not null default '' check (length(paper_code) <= 40),
  exam_date text check (exam_date is null or exam_date glob '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  language text not null default 'en' check (length(language) between 2 and 10),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 1000),
  total_marks real check (total_marks is null or total_marks >= 0),
  -- {"correct": 4, "wrong": -1, "unattempted": 0}
  marking_scheme text
    check (marking_scheme is null or (json_valid(marking_scheme) and json_type(marking_scheme) = 'object')),
  source_note text check (source_note is null or length(source_note) <= 500),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  unique (exam_id, year, session, paper_code)
) strict;
create index if not exists exam_papers_status on exam_papers (status, exam_id, year);

create table if not exists questions (
  -- Random UUIDs (never an autoincrement): ids stay unique across future shards.
  id text primary key check (length(id) between 1 and 64),
  -- The primary exam. Every list and search is scoped by it, so the store can
  -- later be split across D1 databases by exam group (decision 0028).
  exam_id text not null references exams (id) on delete restrict,
  -- Normalised: physics, chemistry, biology, mathematics, ... (Botany -> biology).
  subject text not null
    check (length(subject) between 1 and 40 and subject not glob '*[^a-z_]*'),
  chapter_id text references chapters (id) on delete set null,
  topic text check (topic is null or length(topic) <= 200),
  class_level text check (class_level is null or length(class_level) <= 20),
  question_type text not null default 'mcq_single'
    check (question_type in ('mcq_single', 'mcq_multi', 'numeric', 'assertion_reason', 'match', 'statement')),
  content_format text not null default 'latex' check (content_format in ('latex')),
  stem text not null check (length(stem) between 1 and 20000),
  -- [{"label": "A", "text": "...", "image_key": "..."?}, ...]
  options text not null default '[]' check (json_valid(options) and json_type(options) = 'array'),
  -- {"index": 2} | {"indices": [0, 2]} | {"value": 9.8, "tolerance": 0.1}
  answer text check (answer is null or (json_valid(answer) and json_type(answer) = 'object')),
  explanation text check (explanation is null or length(explanation) <= 20000),
  -- R2 keys in the FILES bucket (served at /files/<key>), not full addresses.
  images text not null default '[]' check (json_valid(images) and json_type(images) = 'array'),
  difficulty text check (difficulty is null or difficulty in ('easy', 'medium', 'hard')),
  -- Matching questions: the two lists shown to students, {"a": [...], "b": [...]}.
  -- The choices stay in options; the correct pairs go in answer.matches.
  match_columns text check (match_columns is null
    or (json_valid(match_columns) and json_type(match_columns) = 'object')),
  -- What kind of picture the question needs ('none', 'figure', 'graph', ...).
  visual_type text check (visual_type is null or length(visual_type) <= 40),
  time_to_solve integer check (time_to_solve is null or time_to_solve between 0 and 36000),
  quality_rating integer check (quality_rating is null or quality_rating between 0 and 100),
  source text not null check (source in ('pyq', 'kiwiteach', 'ai', 'reference', 'import')),
  status text not null default 'draft' check (status in ('draft', 'review', 'verified', 'retired')),
  duplicate_of text references questions (id) on delete set null,
  retired_at integer,
  retired_by text references users (id) on delete set null,
  retire_reason text
    check (retire_reason is null or retire_reason in ('wrong', 'duplicate', 'out_of_syllabus', 'other')),
  -- sha256 of the readable stem and options; null until computed (rehash).
  content_hash text check (content_hash is null or length(content_hash) = 64),
  legacy_table text check (legacy_table is null or length(legacy_table) between 1 and 64),
  legacy_id text check (legacy_id is null or length(legacy_id) between 1 and 64),
  -- Rarely queried provenance: prompt set, model, page, source figure,
  -- layout hints, source passages, upload set, the old row's metadata.
  meta text not null default '{}' check (json_valid(meta) and json_type(meta) = 'object'),
  -- Random practice sets start at a random point of this key.
  sample_key real not null default (abs(random()) / 9223372036854775807.0),
  -- The question's row in questions_fts (kept by the triggers below).
  fts_rowid integer,
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  check ((legacy_table is null) = (legacy_id is null))
) strict;
create index if not exists questions_chapter on questions (chapter_id, status, created_at desc, id)
  where chapter_id is not null;
create index if not exists questions_chapter_difficulty on questions (chapter_id, difficulty, status)
  where chapter_id is not null;
create index if not exists questions_subject
  on questions (exam_id, subject, status, created_at desc, id);
create index if not exists questions_source
  on questions (exam_id, source, status, created_at desc, id);
create index if not exists questions_hash on questions (exam_id, content_hash)
  where content_hash is not null;
create index if not exists questions_unhashed on questions (id) where content_hash is null;
create index if not exists questions_kind
  on questions (exam_id, question_type, difficulty, status);
create index if not exists questions_duplicate on questions (duplicate_of)
  where duplicate_of is not null;
create index if not exists questions_author on questions (created_by, created_at desc)
  where created_by is not null;
create unique index if not exists questions_legacy on questions (legacy_table, legacy_id)
  where legacy_id is not null;

-- Free-form and concept tags, one row each, so a tag filter is an index range.
create table if not exists question_tags (
  question_id text not null references questions (id) on delete cascade,
  tag text not null check (length(tag) between 1 and 100),
  primary key (question_id, tag)
) strict, without rowid;
create index if not exists question_tags_tag on question_tags (tag, question_id);

-- Which exams a question serves. subject, chapter_id, status and created_at are
-- copies from questions (kept by triggers) so "an exam's verified physics
-- questions, newest first" is one covered index range with keyset paging.
create table if not exists question_exams (
  question_id text not null references questions (id) on delete cascade,
  exam_id text not null references exams (id) on delete cascade,
  subject text not null default '',
  chapter_id text,
  status text not null default 'draft',
  created_at integer not null default 0,
  primary key (question_id, exam_id)
) strict, without rowid;
create index if not exists question_exams_subject
  on question_exams (exam_id, status, subject, created_at desc, question_id);
create index if not exists question_exams_chapter
  on question_exams (exam_id, status, chapter_id, created_at desc, question_id)
  where chapter_id is not null;

create table if not exists paper_questions (
  paper_id text not null references exam_papers (id) on delete cascade,
  question_number integer not null check (question_number between 1 and 1000),
  -- The part as printed: Physics, Chemistry, Botany, Zoology, Section B, ...
  section text check (section is null or length(section) between 1 and 80),
  question_id text not null references questions (id) on delete restrict,
  marks real,
  negative_marks real,
  primary key (paper_id, question_number)
) strict, without rowid;
create index if not exists paper_questions_question on paper_questions (question_id);

-- Search: the readable text of stem, options and explanation ($, \ce{}, \text{}
-- and other wrappers dropped, H₂O -> H2O), so "kg" or "H2O" finds LaTeX text.
create virtual table if not exists questions_fts using fts5 (
  question_id unindexed,
  body,
  tokenize = 'unicode61 remove_diacritics 2'
);

create trigger if not exists questions_fts_insert after insert on questions begin
  insert into questions_fts (question_id, body) values (new.id, replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(new.stem || ' ' || coalesce((select group_concat(json_extract(o.value, '$.text'), ' ') from json_each(new.options) o), '') || ' ' || coalesce(new.explanation, ''), '\ce{', ' '), '\text{', ' '), '\mathrm{', ' '), '\textbf{', ' '), '\mathbf{', ' '), '\dfrac', ' '), '\frac', ' '), '\sqrt', ' '), '\left', ' '), '\right', ' '), '\,', ' '), '}{', ' / '), '_', ''), '^', ''), '{', ''), '}', ' '), '$', ' '), '\', ' '), '₀', '0'), '₁', '1'), '₂', '2'), '₃', '3'), '₄', '4'), '₅', '5'), '₆', '6'), '₇', '7'), '₈', '8'), '₉', '9'), '⁰', '0'), '¹', '1'), '²', '2'), '³', '3'), '⁴', '4'), '⁵', '5'), '⁶', '6'), '⁷', '7'), '⁸', '8'), '⁹', '9'));
  update questions set fts_rowid = last_insert_rowid() where id = new.id;
end;

create trigger if not exists questions_fts_update
after update of stem, options, explanation on questions begin
  update questions_fts set body = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(new.stem || ' ' || coalesce((select group_concat(json_extract(o.value, '$.text'), ' ') from json_each(new.options) o), '') || ' ' || coalesce(new.explanation, ''), '\ce{', ' '), '\text{', ' '), '\mathrm{', ' '), '\textbf{', ' '), '\mathbf{', ' '), '\dfrac', ' '), '\frac', ' '), '\sqrt', ' '), '\left', ' '), '\right', ' '), '\,', ' '), '}{', ' / '), '_', ''), '^', ''), '{', ''), '}', ' '), '$', ' '), '\', ' '), '₀', '0'), '₁', '1'), '₂', '2'), '₃', '3'), '₄', '4'), '₅', '5'), '₆', '6'), '₇', '7'), '₈', '8'), '₉', '9'), '⁰', '0'), '¹', '1'), '²', '2'), '³', '3'), '⁴', '4'), '⁵', '5'), '⁶', '6'), '⁷', '7'), '⁸', '8'), '⁹', '9') where rowid = new.fts_rowid;
end;

create trigger if not exists questions_fts_delete after delete on questions begin
  delete from questions_fts where rowid = old.fts_rowid;
end;

create trigger if not exists question_exams_fill after insert on question_exams begin
  update question_exams set
    subject = (select q.subject from questions q where q.id = new.question_id),
    chapter_id = (select q.chapter_id from questions q where q.id = new.question_id),
    status = (select q.status from questions q where q.id = new.question_id),
    created_at = (select q.created_at from questions q where q.id = new.question_id)
  where question_id = new.question_id and exam_id = new.exam_id;
end;

create trigger if not exists question_exams_follow
after update of subject, chapter_id, status on questions begin
  update question_exams set subject = new.subject, chapter_id = new.chapter_id, status = new.status
  where question_id = new.id;
end;

-- The exams. Each is linked to its syllabus collection when one exists.
insert or ignore into exams (id, slug, name, conducting_body, kb_id, sort_order) values
  ('defae934-b7c9-4f25-9c11-e97047736b3f', 'neet', 'NEET (UG)', 'National Testing Agency',
    (select id from knowledge_bases where upper(trim(name)) = 'NEET' order by is_catalog desc, created_at limit 1), 1),
  ('7e2377d8-13ca-476f-9454-b55b2b2196a2', 'jee-main', 'JEE Main', 'National Testing Agency',
    (select id from knowledge_bases where upper(trim(name)) in ('IIT JEE', 'JEE') order by is_catalog desc, created_at limit 1), 2),
  ('e571351d-2c89-4a20-8815-34d6a8f6d7af', 'jee-advanced', 'JEE Advanced', 'Indian Institutes of Technology',
    (select id from knowledge_bases where upper(trim(name)) in ('IIT JEE', 'JEE') order by is_catalog desc, created_at limit 1), 3),
  ('072b95de-ccc3-47ca-8960-89851b2929a6', 'iiser-iat', 'IISER Aptitude Test', 'IISER Joint Admission Committee',
    (select id from knowledge_bases where upper(trim(name)) = 'IISER' order by is_catalog desc, created_at limit 1), 4),
  ('5d15647a-3d1c-49df-b4a0-5a102babd335', 'cuet-ug', 'CUET (UG)', 'National Testing Agency',
    (select id from knowledge_bases where upper(trim(name)) = 'CUET' order by is_catalog desc, created_at limit 1), 5);

-- ---- Copying pyq_questions_neet ------------------------------------------
-- Staged first (dropped at the end) so every rule is visible in one place.
create table if not exists _pyq_0094 (
  id text primary key,
  year integer not null,
  session text not null,
  paper_code text not null,
  paper_id text,
  src_number integer,
  dup_of text,
  question_number integer,
  section text,
  subject text not null,
  chapter_id text,
  topic text,
  class_level text,
  question_type text not null,
  stem text not null,
  stem_missing integer not null,
  options text not null,
  answer_index integer,
  explanation text,
  images text not null,
  difficulty text,
  visual_type text,
  time_to_solve integer,
  created_by text,
  meta text not null,
  tags text not null,
  sample_key real not null,
  created_at integer not null,
  updated_at integer not null
) strict;

insert or ignore into _pyq_0094 (id, year, session, paper_code, src_number, section, subject,
  chapter_id, topic, class_level, question_type, stem, stem_missing, options, answer_index,
  explanation, images, difficulty, visual_type, time_to_solve, created_by, meta, tags,
  sample_key, created_at, updated_at)
select
  p.id,
  coalesce(p.year, 1900),
  case when p.year is null then 'undated' else 'main' end,
  substr(coalesce(trim(p.paper_code), ''), 1, 40),
  -- The number printed on the paper, when it is a plain whole number.
  case when cast(trim(json_extract(p.metadata, '$.source_question_number')) as integer) between 1 and 1000
    and cast(cast(trim(json_extract(p.metadata, '$.source_question_number')) as integer) as text)
      = trim(json_extract(p.metadata, '$.source_question_number'))
    then cast(trim(json_extract(p.metadata, '$.source_question_number')) as integer) end,
  substr(nullif(trim(p.subject_name), ''), 1, 80),
  case
    when lower(trim(p.subject_name)) in ('biology', 'botany', 'zoology') then 'biology'
    when lower(trim(p.subject_name)) in ('mathematics', 'maths', 'math') then 'mathematics'
    when lower(trim(p.subject_name)) in ('physics', 'chemistry') then lower(trim(p.subject_name))
    when nullif(trim(p.subject_name), '') is null
      or lower(trim(p.subject_name)) glob '*[^a-z ]*' then 'other'
    else substr(replace(lower(trim(p.subject_name)), ' ', '_'), 1, 40)
  end,
  (select c.id from chapters c
    where c.kb_id = (select kb_id from exams where slug = 'neet')
      and lower(trim(c.name)) = lower(trim(p.chapter_name)) limit 1),
  substr(coalesce(nullif(trim(p.topic_tag), ''), nullif(trim(p.chapter_name), '')), 1, 200),
  substr(nullif(trim(replace(p.class_name, 'Class', '')), ''), 1, 20),
  case lower(trim(p.question_type))
    when 'reasoning' then 'assertion_reason'
    when 'assertion' then 'assertion_reason'
    when 'assertion_reason' then 'assertion_reason'
    when 'match' then 'match'
    when 'matching' then 'match'
    when 'statement' then 'statement'
    when 'statements' then 'statement'
    else 'mcq_single'
  end,
  coalesce(nullif(trim(p.question_text), ''), '(question text missing)'),
  nullif(trim(p.question_text), '') is null,
  -- One canonical option list: the JSON array when it has entries (strings or
  -- {text|html} objects), else choice_a..d.
  case when json_valid(p.options) and json_type(p.options) = 'array' and json_array_length(p.options) > 0
    then (select json_group_array(json_object('label', char(65 + e.key), 'text',
        trim(case when e.type in ('text', 'integer', 'real') then cast(e.value as text)
          else coalesce(json_extract(e.value, '$.text'), json_extract(e.value, '$.html'), '') end)))
      from json_each(p.options) e)
    else (select json_group_array(json_object('label', char(65 + e.key), 'text', trim(coalesce(e.value, ''))))
      from json_each(json_array(p.choice_a, p.choice_b, p.choice_c, p.choice_d)) e)
  end,
  -- correct_index (0-based) wins; the letter fills in when the index is missing.
  coalesce(p.correct_index,
    case upper(trim(replace(replace(p.correct_answer, '(', ''), ')', '')))
      when 'A' then 0 when 'B' then 1 when 'C' then 2 when 'D' then 3 end),
  nullif(trim(p.explanation), ''),
  -- '/files/pyq-images/neet/2012/<uuid>/<file>.jpg' -> 'pyq-images/neet/2012/<uuid>/<file>.jpg'
  case when nullif(trim(p.image_url), '') is null then '[]'
    when trim(p.image_url) like '/files/%' then json_array(substr(trim(p.image_url), 8))
    else json_array(trim(p.image_url)) end,
  case when lower(trim(p.difficulty)) in ('easy', 'medium', 'hard') then lower(trim(p.difficulty)) end,
  nullif(trim(p.question_format), ''),
  case when p.time_to_solve between 0 and 36000 then p.time_to_solve end,
  (select u.id from users u where u.id = p.uploaded_by),
  -- Everything else the old row held (nothing is dropped; null fields omitted).
  json_patch('{}', json_object(
    'source_exam', p.source_exam,
    'source_figure_url', nullif(trim(p.source_figure_url), ''),
    'upload_set_id', p.upload_set_id,
    'kb_id', p.kb_id,
    'uploaded_by', p.uploaded_by,
    'question_format', p.question_format,
    'correct_answer', p.correct_answer,
    'legacy_metadata', case when json_valid(p.metadata) then json(p.metadata) end)),
  case when json_valid(p.tags) and json_type(p.tags) = 'array' then p.tags else '[]' end,
  coalesce(p.sample_key, abs(random()) / 9223372036854775807.0),
  coalesce(cast(strftime('%s', p.created_at) as integer), unixepoch()),
  coalesce(cast(strftime('%s', p.updated_at) as integer), unixepoch())
from pyq_questions_neet p
where not exists (
  select 1 from questions q where q.legacy_table = 'pyq_questions_neet' and q.legacy_id = p.id);

-- One NEET paper per year and paper code ('undated' rows go to a draft paper).
insert or ignore into exam_papers (id, exam_id, year, session, paper_code, status, source_note)
select
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4'
    || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1)
    || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  (select id from exams where slug = 'neet'),
  s.year, s.session, s.paper_code,
  case when s.session = 'undated' then 'draft' else 'published' end,
  'Copied from pyq_questions_neet (migration 0094)'
from (select distinct year, session, paper_code from _pyq_0094) s;

update _pyq_0094 set paper_id = (
  select x.id from exam_papers x
  where x.exam_id = (select id from exams where slug = 'neet')
    and x.year = _pyq_0094.year and x.session = _pyq_0094.session
    and x.paper_code = _pyq_0094.paper_code);

-- One question uploaded twice: rows on the same paper with the same number,
-- subject and answer. The version with $ maths delimiters is kept (if both or
-- neither have them, the earliest by created_at, then id); the other becomes a
-- retired question pointing at it, outside the paper.
update _pyq_0094 set dup_of = (
  select k.id from _pyq_0094 k
  where k.paper_id = _pyq_0094.paper_id and k.src_number = _pyq_0094.src_number
    and lower(k.section) is lower(_pyq_0094.section) and k.answer_index is _pyq_0094.answer_index
  order by (instr(k.stem, '$') > 0 or instr(k.options, '$') > 0) desc, k.created_at, k.id
  limit 1)
where src_number is not null;
update _pyq_0094 set dup_of = null where dup_of = id;

-- Question numbers: the printed number when it is the first use in its paper;
-- a missing number, or one a different question already uses, goes after the
-- paper's highest (and the question stays a draft for an operator to check).
-- No row is dropped.
update _pyq_0094 set question_number = src_number
where dup_of is null and id in (
  select r.id from (
    select s.id, row_number() over (partition by s.paper_id, s.src_number order by s.created_at, s.id) rn
    from _pyq_0094 s where s.src_number is not null and s.dup_of is null) r
  where r.rn = 1)
  and not exists (
    select 1 from paper_questions pq
    where pq.paper_id = _pyq_0094.paper_id and pq.question_number = _pyq_0094.src_number);

update _pyq_0094 set question_number = (
  select max(
      coalesce((select max(m.src_number) from _pyq_0094 m where m.paper_id = r.paper_id), 0),
      coalesce((select max(pq.question_number) from paper_questions pq where pq.paper_id = r.paper_id), 0))
    + r.rn
  from (
    select s.id, s.paper_id,
      row_number() over (partition by s.paper_id order by s.created_at, s.id) rn
    from _pyq_0094 s where s.question_number is null and s.dup_of is null) r
  where r.id = _pyq_0094.id)
where question_number is null and dup_of is null;

-- Retired when it is a second upload (see above). Verified when it has text, two or more options, an answer that is one of
-- them and its printed number; otherwise a draft (hidden from students).
insert or ignore into questions (id, exam_id, subject, chapter_id, topic, class_level, question_type,
  content_format, stem, options, answer, explanation, images, difficulty, visual_type,
  time_to_solve, source, status, duplicate_of, retired_at, retire_reason, legacy_table, legacy_id,
  meta, sample_key, created_by, created_at, updated_at)
select
  s.id, (select id from exams where slug = 'neet'), s.subject, s.chapter_id, s.topic, s.class_level, s.question_type, 'latex', s.stem,
  s.options,
  case when s.answer_index between 0 and json_array_length(s.options) - 1
    then json_object('index', s.answer_index) end,
  s.explanation, s.images, s.difficulty, s.visual_type, s.time_to_solve, 'pyq',
  case when s.dup_of is not null then 'retired'
    when s.stem_missing = 0
      and s.answer_index between 0 and json_array_length(s.options) - 1
      and json_extract(s.options, '$[' || s.answer_index || '].text') <> ''
      and (select count(*) from json_each(s.options) o where json_extract(o.value, '$.text') <> '') >= 2
      and s.question_number = s.src_number
    then 'verified' else 'draft' end,
  s.dup_of, case when s.dup_of is not null then s.updated_at end,
  case when s.dup_of is not null then 'duplicate' end,
  'pyq_questions_neet', s.id,
  case when s.dup_of is not null
    then json_set(s.meta, '$.retire_note', 'same question uploaded twice (formatting differs)') else s.meta end,
  s.sample_key, s.created_by, s.created_at, s.updated_at
from _pyq_0094 s;

insert or ignore into paper_questions (paper_id, question_number, section, question_id)
select paper_id, question_number, section, id from _pyq_0094 where dup_of is null;

insert or ignore into question_exams (question_id, exam_id)
select id, (select id from exams where slug = 'neet') from _pyq_0094;

insert or ignore into question_tags (question_id, tag)
select s.id, substr(trim(t.value), 1, 100) from _pyq_0094 s, json_each(s.tags) t
where t.type = 'text' and trim(t.value) <> '';

drop table _pyq_0094;
