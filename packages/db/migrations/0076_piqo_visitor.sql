-- Signup attribution for Piqo analytics. piqo.js (loaded on the site and the
-- app) keeps a first-party `piqo_visitor` cookie; the visitor id it holds is
-- stored on the account when it is created, as the old app stored it in the
-- Supabase user's metadata (piqo_visitor_id). Null for accounts created
-- without the cookie (no analytics, blocked scripts, older accounts).
alter table users add column piqo_visitor_id text check (
  piqo_visitor_id is null or (length(piqo_visitor_id) between 1 and 128)
);
create index users_piqo_signups on users (created_at) where piqo_visitor_id is not null;
