-- Settings and admin: a code teachers use to join a school as staff.
-- Unguessable, like class codes; a school owner or admin can replace it.
alter table schools add column staff_code text check (staff_code is null or length(staff_code) = 10);
create unique index schools_staff_code on schools (staff_code) where staff_code is not null;
