-- Drop the tables nothing uses (decision 0027). The deploy saves each one's
-- rows as a downloadable backup first (scripts/backup-unused-tables.sh), and
-- D1 Time Travel can restore the database to before this migration.
--
-- platform_skills is emptied, not dropped: ai_skills.platform_skill_id still
-- references it, and SQLite refuses writes to ai_skills once that table is
-- gone. Emptying it sets every platform_skill_id to null (on delete set null).
drop table blog_posts;
drop table prompt_versions;
drop table question_quality_findings;
drop table question_quality_checks;
drop table app_errors;
drop table platform_branding;
drop table syllabus_entries;
drop table syllabus_sets;
drop table subjects;
drop table kb_classes;
delete from platform_skills;
