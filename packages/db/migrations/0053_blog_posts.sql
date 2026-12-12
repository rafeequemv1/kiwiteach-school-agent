-- Blog posts written by KiwiTeach operators in the app (docs/decisions/0022-blog.md).
-- Published posts appear on the public site next to the posts kept in its files;
-- a post here with the same slug takes their place.
--
-- status: draft (never public), scheduled (public once published_at has
-- passed) or published. published_at is Unix seconds and set unless draft.
-- tags and faqs are JSON arrays; body is Markdown, rendered to safe HTML.
create table blog_posts (
  id text primary key check (length(id) between 1 and 64),
  slug text not null unique check (
    length(slug) between 1 and 120
    and slug not glob '*[^a-z0-9-]*'
    and slug not like '-%'
    and slug not like '%-'
    and instr(slug, '--') = 0
  ),
  title text not null check (length(title) between 1 and 200),
  excerpt text not null default '' check (length(excerpt) <= 500),
  body text not null default '' check (length(body) <= 100000),
  category text not null default 'General' check (length(category) between 1 and 60),
  tags text not null default '[]' check (json_valid(tags) and json_type(tags) = 'array'),
  cover_image_url text check (cover_image_url is null or length(cover_image_url) <= 2000),
  cover_alt text not null default '' check (length(cover_alt) <= 300),
  author_name text not null default 'KiwiTeach' check (length(author_name) between 1 and 120),
  seo_title text not null default '' check (length(seo_title) <= 200),
  seo_description text not null default '' check (length(seo_description) <= 320),
  faqs text not null default '[]' check (json_valid(faqs) and json_type(faqs) = 'array'),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  published_at integer check (published_at is null or published_at >= 0),
  created_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch()),
  check (status = 'draft' or published_at is not null)
) strict;

create index blog_posts_public on blog_posts (status, published_at);
