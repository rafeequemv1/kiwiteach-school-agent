-- AI question generation from a chapter's knowledge (decision 0024). A job
-- covers one or more chapters (the batch forge); each chapter is an item,
-- generated a few questions at a time in short background chunks, each chunk
-- claiming the job's lease so only one runs at once. Questions land here as
-- drafts; an operator edits, regenerates, discards or approves each, and only
-- approval copies it into question_bank_neet, where it waits for review.
create table kb_gen_jobs (
  id text primary key check (length(id) = 36),
  kb_id text not null references knowledge_bases (id) on delete cascade,
  question_type text not null check (question_type in ('mcq', 'assertion', 'statements', 'matching')),
  easy integer not null check (easy between 0 and 30),
  medium integer not null check (medium between 0 and 30),
  hard integer not null check (hard between 0 and 30),
  topic text check (topic is null or length(topic) <= 200),
  prompt_set_id text references kb_prompt_sets (id) on delete set null,
  status text not null default 'running' check (status in ('running', 'done', 'cancelled')),
  lease_until integer not null default 0,
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index kb_gen_jobs_kb on kb_gen_jobs (kb_id, created_at);

create table kb_gen_items (
  id text primary key check (length(id) = 36),
  job_id text not null references kb_gen_jobs (id) on delete cascade,
  chapter_id text not null references chapters (id) on delete cascade,
  position integer not null check (position >= 0),
  planned integer not null check (planned between 1 and 90),
  attempted integer not null default 0 check (attempted >= 0),
  produced integer not null default 0 check (produced >= 0),
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed')),
  error text check (error is null or length(error) <= 500),
  updated_at integer not null default (unixepoch()),
  unique (job_id, chapter_id)
) strict;
create index kb_gen_items_job on kb_gen_items (job_id, position);

create table kb_question_drafts (
  id text primary key check (length(id) = 36),
  job_id text references kb_gen_jobs (id) on delete set null,
  kb_id text not null references knowledge_bases (id) on delete cascade,
  chapter_id text not null references chapters (id) on delete cascade,
  question_text text not null check (length(question_text) between 1 and 20000),
  options text not null check (json_valid(options) and json_type(options) = 'array'),
  correct_index integer check (correct_index is null or correct_index between 0 and 5),
  explanation text check (explanation is null or length(explanation) <= 20000),
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  question_type text not null check (question_type in ('mcq', 'assertion', 'statements', 'matching')),
  topic_tag text check (topic_tag is null or length(topic_tag) <= 200),
  model text check (model is null or length(model) <= 100),
  prompt_set_id text references kb_prompt_sets (id) on delete set null,
  prompt_set_name text check (prompt_set_name is null or length(prompt_set_name) <= 100),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index kb_question_drafts_chapter on kb_question_drafts (kb_id, chapter_id, created_at);
create index kb_question_drafts_job on kb_question_drafts (job_id);
