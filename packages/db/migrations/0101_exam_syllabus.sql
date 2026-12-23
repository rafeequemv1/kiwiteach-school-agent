-- Each exam's syllabus, by year. A topic is stable across years: a year only lists
-- which topics it contains, so when a topic is dropped the questions mapped to it
-- can be found (Admin > Syllabus) and later retired as out of syllabus.
create table exam_syllabuses (
  id text primary key check (length(id) = 36),
  exam_id text not null references exams (id) on delete cascade,
  year integer not null check (year between 1900 and 2100),
  title text not null check (length(title) between 1 and 200),
  -- Who published it ("NMC", "NTA information bulletin", ...).
  source text not null check (length(source) between 1 and 300),
  source_url text check (
    source_url is null
    or ((source_url like 'https://%' or source_url like 'http://%') and length(source_url) <= 2000)
  ),
  note text check (note is null or length(note) <= 1000),
  -- The day the text was last compared with the official one.
  checked_on text check (checked_on is null or checked_on glob '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  is_current integer not null default 0 check (is_current in (0, 1)),
  created_at integer not null default (unixepoch()),
  unique (exam_id, year)
) strict;
-- At most one current syllabus per exam.
create unique index exam_syllabuses_current on exam_syllabuses (exam_id) where is_current = 1;

create table syllabus_topics (
  id text primary key check (length(id) = 36),
  exam_id text not null references exams (id) on delete cascade,
  code text not null check (length(code) between 1 and 60),
  subject text not null check (length(subject) between 1 and 60),
  unit text not null check (length(unit) between 1 and 300),
  title text not null check (length(title) between 1 and 500),
  detail text check (detail is null or length(detail) <= 5000),
  chapter_id text references chapters (id) on delete set null,
  -- 'official': the syllabus's own words; 'ncert': an NCERT section heading that
  -- stands in where the official text names no topics.
  origin text not null default 'official' check (origin in ('official', 'ncert')),
  position integer not null default 0 check (position >= 0),
  created_at integer not null default (unixepoch()),
  unique (exam_id, code)
) strict;
create index syllabus_topics_chapter on syllabus_topics (chapter_id) where chapter_id is not null;

-- Which topics a year contains, in that year's order.
create table syllabus_year_topics (
  syllabus_id text not null references exam_syllabuses (id) on delete cascade,
  topic_id text not null references syllabus_topics (id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  primary key (syllabus_id, topic_id)
) strict, without rowid;
create index syllabus_year_topics_topic on syllabus_year_topics (topic_id);

-- The topics a question tests. A question that serves two exams has topics of both;
-- is_main marks the main one within each exam.
create table question_topics (
  question_id text not null references questions (id) on delete cascade,
  topic_id text not null references syllabus_topics (id) on delete cascade,
  is_main integer not null default 0 check (is_main in (0, 1)),
  primary key (question_id, topic_id)
) strict, without rowid;
create index question_topics_topic on question_topics (topic_id, question_id);
