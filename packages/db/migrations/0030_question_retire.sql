-- Content tools (decision 0016): operators retire bad questions instead of
-- deleting them, and every question gets a hash of its normalised stem so
-- imports and the duplicate finder can spot copies.
--
-- A retired question is hidden from browsing, review and test building, but
-- the row stays: class tests, exams and attempts that used it still read it.

alter table question_bank_neet add column retired_at integer;
alter table question_bank_neet add column retired_by text references users (id);
alter table question_bank_neet add column retire_reason text
  check (retire_reason is null or retire_reason in ('wrong', 'duplicate', 'out_of_syllabus', 'other'));
-- For a duplicate: the question that was kept.
alter table question_bank_neet add column duplicate_of text;
-- packages/shared/src/content-tools.ts stemHash(); null until computed.
alter table question_bank_neet add column stem_hash text
  check (stem_hash is null or length(stem_hash) between 8 and 32);

create index question_bank_neet_stem_hash on question_bank_neet (stem_hash) where stem_hash is not null;
create index question_bank_neet_retired on question_bank_neet (retired_at, id) where retired_at is not null;
