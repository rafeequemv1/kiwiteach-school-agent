-- KiwiTeach's own branding and AI model choice, set by operators in the admin
-- pages (decision 0021). Not per school: schools have their own branding.

-- One row ('default') once an operator saves; until then the app's built-in
-- values apply.
create table platform_branding (
  id text primary key check (id = 'default'),
  product_name text not null check (length(product_name) between 1 and 60),
  tagline text check (tagline is null or length(tagline) <= 120),
  support_email text check (
    support_email is null or (length(support_email) <= 254 and support_email like '%_@_%._%')
  ),
  primary_color text check (
    primary_color is null or (length(primary_color) = 7 and primary_color glob '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')
  ),
  accent_color text check (
    accent_color is null or (length(accent_color) = 7 and accent_color glob '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')
  ),
  logo_key text check (logo_key is null or length(logo_key) <= 200),
  updated_by text references users (id) on delete set null,
  updated_at integer not null default (unixepoch())
) strict;

-- The Workers AI model for each job: 'chat' (answers and tools) and 'assist'
-- (chat summaries, content suggestions). No row: AI_CHAT_MODEL, then the
-- default in code.
create table platform_ai_settings (
  slot text primary key check (slot in ('chat', 'assist')),
  model text not null check (length(model) between 1 and 100),
  updated_by text references users (id) on delete set null,
  updated_at integer not null default (unixepoch())
) strict, without rowid;
