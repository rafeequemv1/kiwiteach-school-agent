-- The NCERT chapter and section a question comes from, e.g. "NCERT Class 12 Physics,
-- Chapter 3 Current Electricity, Section 3.9 Electrical Energy, Power". Shown on the
-- public question pages (/neet/questions/<slug>).
--
-- The production database got this column by hand before this migration existed; this
-- migration is recorded there as applied, and it creates the column everywhere else.
alter table questions add column ncert_source text;
