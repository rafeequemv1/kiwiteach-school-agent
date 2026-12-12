-- Personal access tokens for KiwiTeach's own MCP server (Settings, Connect
-- Claude / Cursor): a teacher connects an outside AI app to the School Agent's
-- read tools in one school. Only the token's SHA-256 is stored; the token is
-- shown once when it is made. A token belongs to one person in one school and
-- stops working when revoked, expired, or when the person leaves the school.
create table personal_access_tokens (
  id text primary key check (length(id) = 36),
  user_id text not null references users (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  token_hash text not null unique check (length(token_hash) = 64),
  -- The token's first characters, to tell tokens apart in the list.
  prefix text not null check (length(prefix) between 8 and 20),
  created_at integer not null default (unixepoch()),
  last_used_at integer,
  expires_at integer,
  revoked_at integer
) strict;

create index personal_access_tokens_user on personal_access_tokens (user_id, school_id, created_at);

create trigger personal_access_tokens_limit before insert on personal_access_tokens
when (select count(*) from personal_access_tokens
      where user_id = new.user_id and school_id = new.school_id and revoked_at is null) >= 10
begin
  select raise(abort, 'access_token_limit');
end;
