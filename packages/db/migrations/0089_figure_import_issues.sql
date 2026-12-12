-- Copying question figures from outside websites into our own R2 storage
-- (operators; decision 0023 left some figure addresses on old hosts). A
-- background job fetches each outside image, stores it under
-- question-figures/imported/<hash>.<ext> and rewrites the address in place.
-- Addresses it cannot copy (an HTTP error, not an image, too big, a blocked
-- or unreachable host) are left unchanged and logged here, one row per
-- question, field and address, so operators can fix them by hand.
create table figure_import_issues (
  id text primary key check (length(id) = 36),
  source text not null check (source in ('bank', 'pyq', 'reference', 'chapter')),
  row_id text not null check (length(row_id) between 1 and 64),
  field text not null check (length(field) between 1 and 40),
  url text not null check (length(url) between 1 and 2000),
  host text not null check (length(host) <= 255),
  reason text not null
    check (reason in ('http_error', 'not_image', 'too_big', 'blocked', 'unreachable',
      'not_https', 'redirects')),
  detail text check (detail is null or length(detail) <= 300),
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  unique (source, row_id, field, url)
) strict;
create index figure_import_issues_url on figure_import_issues (url);
create index figure_import_issues_recent on figure_import_issues (updated_at);
