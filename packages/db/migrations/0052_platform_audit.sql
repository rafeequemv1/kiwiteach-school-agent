-- Changes operators make outside any school (platform roles, branding, AI
-- models, prompts). audit_log needs a school, so these get their own log.
create table platform_audit_log (
  id integer primary key,
  actor_id text references users (id) on delete set null,
  action text not null check (length(action) between 1 and 64),
  target text check (target is null or length(target) <= 200),
  meta text check (meta is null or (json_valid(meta) and length(meta) <= 4000)),
  request_id text check (request_id is null or length(request_id) <= 64),
  created_at integer not null default (unixepoch())
) strict;
