-- School branding, email invitations (migration 0012).

alter table schools add column brand_color text
  check (brand_color is null or brand_color glob '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]');
alter table schools add column logo_key text check (logo_key is null or length(logo_key) <= 200);

-- An invitation is matched by the invited person's verified sign-in email.
create table school_invites (
  school_id text not null references schools (id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 3 and 254),
  role text not null check (role in ('admin', 'teacher', 'student')),
  invited_by text references users (id) on delete set null,
  -- The inviter's name as it was when they sent it; the invited person cannot
  -- read other people's profiles before they join.
  inviter_name text check (inviter_name is null or length(inviter_name) <= 120),
  created_at integer not null default (unixepoch()),
  expires_at integer not null,
  primary key (school_id, email)
) strict, without rowid;
create index school_invites_email on school_invites (email);

create trigger school_invites_limit before insert on school_invites
when (select count(*) from school_invites where school_id = new.school_id) >= 500
begin
  select raise(abort, 'invite_limit');
end;
