-- Knowledge bases (decision 0024): operators create, rename and delete the
-- collections themselves, tag each with its exam, and upload PDF or text
-- context files per chapter. Files live in R2 under knowledge/<kb>/<id>; the
-- text read from each (Workers AI document conversion for PDFs) is kept in R2
-- at knowledge/<kb>/<id>.txt and fed to the AI as the chapter's context.
alter table knowledge_bases add column exam text
  check (exam is null or length(exam) between 1 and 80);

create table kb_files (
  id text primary key check (length(id) = 36),
  kb_id text not null references knowledge_bases (id) on delete cascade,
  chapter_id text not null references chapters (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 200),
  content_type text not null
    check (content_type in ('application/pdf', 'text/plain', 'text/markdown')),
  size_bytes integer not null check (size_bytes between 1 and 26214400),
  file_key text not null check (length(file_key) between 1 and 300),
  text_key text check (text_key is null or length(text_key) between 1 and 300),
  text_chars integer not null default 0 check (text_chars >= 0),
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  error text check (error is null or length(error) <= 500),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;
create index kb_files_chapter on kb_files (kb_id, chapter_id, created_at);
