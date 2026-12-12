-- Remote MCP servers a teacher connects to the AI chat (Settings, MCP connect).
-- Each belongs to one teacher in one school and nobody else can read it (see
-- guard-rules.ts). Only https URLs on public hosts are accepted (checked by
-- the API). The optional bearer token is stored encrypted (AES-GCM with a key
-- derived from AUTH_SECRET); the plain token never leaves the Worker.
create table mcp_servers (
  id text primary key check (length(id) = 36),
  school_id text not null references schools (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  url text not null check (length(url) between 9 and 500 and url like 'https://%'),
  token_enc text check (token_enc is null or length(token_enc) <= 4000),
  enabled integer not null default 1 check (enabled in (0, 1)),
  -- The server's tools as last listed: JSON array of
  -- { name, description, inputSchema, enabled }.
  tools text not null default '[]' check (json_valid(tools) and length(tools) <= 64000),
  last_error text check (last_error is null or length(last_error) <= 300),
  checked_at integer,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

create index mcp_servers_user_school on mcp_servers (user_id, school_id, created_at);

create trigger mcp_servers_limit before insert on mcp_servers
when (select count(*) from mcp_servers
      where user_id = new.user_id and school_id = new.school_id) >= 10
begin
  select raise(abort, 'mcp_server_limit');
end;
