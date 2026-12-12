-- Saved outputs of the AI chat: slide decks, mind maps and charts the chat
-- made, kept per teacher and school so they can be opened again (and decks
-- edited) after a reload. Private to the teacher, like their chats (see
-- guard-rules.ts). Small bodies stay in the row; large ones go to R2
-- (FILES, under ai-outputs/) and the row keeps the key.
create table ai_saved_outputs (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  -- The chat that made it; kept when the chat is deleted.
  chat_id text references ai_chats (id) on delete set null,
  kind text not null check (kind in ('slides', 'mindmap', 'chart')),
  title text not null check (length(title) between 1 and 200),
  -- The block's source (slides, mind map) or the chart as JSON; null when in R2.
  body text check (body is null or length(body) <= 32000),
  r2_key text check (r2_key is null or length(r2_key) <= 300),
  bytes integer not null default 0 check (bytes >= 0),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  check ((body is null) <> (r2_key is null))
) strict;

create index ai_saved_outputs_user_school on ai_saved_outputs (user_id, school_id, updated_at desc);

create trigger ai_saved_outputs_limit before insert on ai_saved_outputs
when (select count(*) from ai_saved_outputs
      where user_id = new.user_id and school_id = new.school_id) >= 500
begin
  select raise(abort, 'saved_output_limit');
end;
