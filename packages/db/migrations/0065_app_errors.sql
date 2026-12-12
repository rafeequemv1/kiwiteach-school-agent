-- Server errors (5xx) for the operators' DB assistant (migration 0065). One row
-- per failed request of a signed-in user: the stable error code, the route
-- pattern (never the raw path or any request data), the method and the
-- request id to find the log line. Kept for 30 days.
create table app_errors (
  id integer primary key,
  user_id text references users (id) on delete set null,
  status integer not null check (status between 500 and 599),
  code text not null check (length(code) between 1 and 64),
  method text not null check (length(method) between 1 and 10),
  route text not null check (length(route) between 1 and 200),
  request_id text check (request_id is null or length(request_id) <= 64),
  created_at integer not null default (unixepoch())
) strict;
create index app_errors_created on app_errors (created_at);

create trigger app_errors_prune after insert on app_errors
begin
  delete from app_errors where created_at < unixepoch() - 30 * 86400;
end;
