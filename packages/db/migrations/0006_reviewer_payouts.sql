-- Payments to question reviewers, recorded by operators after paying them
-- (as in the old app's reviewer_payouts). Reviewers earn ₹500 per 300 reviews;
-- what they are owed is what they earned minus what is recorded here.

create table reviewer_payouts (
  id text primary key check (length(id) = 36),
  reviewer_id text not null references users (id) on delete cascade,
  amount_rupees integer not null check (amount_rupees > 0 and amount_rupees <= 1000000),
  note text check (note is null or length(note) <= 500),
  -- The day the money was sent, in seconds since 1970 (operators may backdate it).
  paid_at integer not null,
  paid_by text not null references users (id),
  created_at integer not null default (unixepoch())
) strict;
create index reviewer_payouts_reviewer on reviewer_payouts (reviewer_id, paid_at);
