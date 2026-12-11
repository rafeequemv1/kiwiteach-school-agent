-- Printing class tests: layouts, branding on papers, paper sets (decision 0007).

-- The school's branding on printed papers and its default paper layout.
-- Both are JSON checked by the API's contract (PaperBranding, PaperLayout).
create table school_paper_settings (
  school_id text primary key references schools (id) on delete cascade,
  branding text not null check (json_valid(branding) and length(branding) <= 2000),
  defaults text check (defaults is null or (json_valid(defaults) and length(defaults) <= 8000)),
  updated_at integer not null default (unixepoch())
) strict;

-- A test's own paper layout; without one the school's default is used.
create table class_test_layouts (
  test_id text primary key references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  layout text not null check (json_valid(layout) and length(layout) <= 8000),
  updated_at integer not null default (unixepoch())
) strict;

-- Paper sets A to D of a test (the old app's test_variants): the order of the
-- test's question ids, and option orders by question id.
create table class_test_variants (
  test_id text not null references class_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  set_code text not null check (set_code in ('A', 'B', 'C', 'D')),
  shuffle_options integer not null check (shuffle_options in (0, 1)),
  question_order text not null
    check (json_valid(question_order) and json_type(question_order) = 'array'
      and length(question_order) <= 200000),
  option_orders text not null
    check (json_valid(option_orders) and json_type(option_orders) = 'object'
      and length(option_orders) <= 200000),
  created_at integer not null default (unixepoch()),
  primary key (test_id, set_code)
) strict, without rowid;
create index class_test_variants_school on class_test_variants (school_id);
