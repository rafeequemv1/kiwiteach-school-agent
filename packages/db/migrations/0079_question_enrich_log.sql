-- Bulk AI enrichment of bank questions (Admin > Question table > Enrich).
-- Every question a run visits gets rows here: one per field it filled, or a
-- single 'none' row when the model gave nothing usable, so a run never visits
-- a question twice and operators can see what was written. Operators only.
create table question_enrich_log (
  id text primary key check (length(id) = 36),
  job_id text not null check (length(job_id) between 1 and 100),
  run_id text not null check (length(run_id) = 36),
  question_id text not null references question_bank_neet (id) on delete cascade,
  field text not null
    check (field in ('difficulty', 'topic', 'answer', 'explanation', 'rating', 'time', 'none')),
  value text check (value is null or length(value) <= 20000),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch())
) strict;
create index question_enrich_log_run on question_enrich_log (run_id, question_id);
create index question_enrich_log_job on question_enrich_log (job_id, created_at);
