-- Demo mode (docs/decisions/0018-pwa-and-demo.md): "Try a demo" makes a
-- throwaway account and school, filled with sample data, for 24 hours.
--
-- A demo account's email is under demo.kiwiteach.invalid, which no one can
-- receive mail at, so no one can sign in to it with a code or Google. Its
-- session, school and sample students are deleted by the daily job once
-- demo_expires_at has passed. Real accounts keep it null.
alter table users add column demo_expires_at integer check (
  demo_expires_at is null or email like '%@demo.kiwiteach.invalid'
);
create index users_demo_expires on users (demo_expires_at) where demo_expires_at is not null;

-- Demos started per address per day (the key is a hash, never the address),
-- on top of the per-minute limiter. The daily job deletes past days.
create table demo_starts (
  ip_key text not null check (length(ip_key) = 64),
  day text not null check (day glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  starts integer not null default 1 check (starts >= 1),
  primary key (ip_key, day)
) strict, without rowid;
