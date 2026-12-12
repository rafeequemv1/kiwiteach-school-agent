-- Study materials (decision 0023): files, links and notes that KiwiTeach
-- operators publish for a question bank collection, optionally for one of its
-- chapters. A school sees a collection's materials exactly when it may use
-- the collection (school_question_banks: catalog, grant or plan). Files live
-- in R2 under study-materials/<kb>/<id>; the Worker streams them to signed-in
-- staff of such a school, never through a public URL.
create table study_materials (
  id text primary key check (length(id) = 36),
  kb_id text not null references knowledge_bases (id) on delete cascade,
  chapter_id text references chapters (id) on delete set null,
  kind text not null check (kind in ('pdf', 'image', 'link', 'note')),
  title text not null check (length(title) between 1 and 200),
  description text check (description is null or length(description) <= 2000),
  file_key text check (file_key is null or length(file_key) <= 300),
  file_name text check (file_name is null or length(file_name) between 1 and 200),
  content_type text check (
    content_type is null or content_type in ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')
  ),
  size_bytes integer check (size_bytes is null or size_bytes between 1 and 52428800),
  url text check (url is null or (length(url) <= 2000 and url like 'https://%')),
  body text check (body is null or length(body) between 1 and 20000),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  check (
    (kind in ('pdf', 'image') and file_key is not null and file_name is not null
      and content_type is not null and size_bytes is not null and url is null and body is null)
    or (kind = 'link' and url is not null and file_key is null and body is null)
    or (kind = 'note' and body is not null and file_key is null and url is null)
  ),
  check (kind <> 'pdf' or content_type = 'application/pdf'),
  check (kind <> 'image' or content_type like 'image/%')
) strict;
create index study_materials_kb on study_materials (kb_id, chapter_id, created_at);
