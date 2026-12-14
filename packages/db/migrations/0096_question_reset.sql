-- Fresh start for questions (decision 0028, phase 2). The owner chose to
-- remove every existing question and fill the shared question store again
-- from new uploads, so the app reads and writes only `questions` from now on.
-- A full backup was taken first, to R2: kiwiteach-archive/backups/2026-12-14-questions/
-- (question_bank_neet in ten parts, 9,258 rows; questions 132; paper_questions
-- 118; exam_papers 1; question_exams 132; question_review_marks 4,120).
--
-- Kept: exams (the five rows), mock tests and their 120 questions, every
-- knowledge base, chapter, chapter topic, knowledge file, study material and
-- generation draft, and every file in R2.
--
-- Children first, so this works whether or not foreign keys cascade; running
-- it again deletes nothing. 0097 re-points the tables that referenced the old
-- bank at `questions` and drops question_bank_neet.

-- 1. Empty the question store. Deleting a question runs questions_fts_delete,
-- which removes its search row; the last statement clears any search row
-- left without a question (a plain DELETE is safe on this FTS5 table: it
-- stores its own content).
delete from paper_questions;
delete from question_tags;
delete from question_exams;
update questions set duplicate_of = null where duplicate_of is not null;
delete from questions;
delete from questions_fts;
delete from exam_papers;

-- 2. Everything that pointed at a question of the old bank or the store.
delete from question_review_marks;
delete from question_flags;
delete from class_test_questions;
delete from question_usage;
delete from question_enrich_log;
update reference_questions set promoted_question_id = null where promoted_question_id is not null;
delete from question_embeddings where source in ('bank', 'pyq');
delete from figure_import_issues where source in ('bank', 'pyq');
-- Paper sets and practice sets list question ids in JSON: every id they hold
-- is gone, so they go too (a test's sets are made again when it is printed).
delete from class_test_variants;
delete from practice_sessions;
