-- Knowledge files may also be Word documents (.docx, and old .doc): their
-- text is read by Workers AI document conversion, or from the .docx's own
-- word/document.xml when conversion cannot read it. SQLite cannot change a
-- check, so kb_files is rebuilt with the wider list; no table references it
-- and no rows are lost.
pragma defer_foreign_keys = on;

create table kb_files_copy as select * from kb_files;
drop table kb_files;

create table kb_files (
  id text primary key check (length(id) = 36),
  kb_id text not null references knowledge_bases (id) on delete cascade,
  chapter_id text not null references chapters (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 200),
  content_type text not null
    check (content_type in ('application/pdf', 'text/plain', 'text/markdown',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword')),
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

insert into kb_files select * from kb_files_copy;
drop table kb_files_copy;
