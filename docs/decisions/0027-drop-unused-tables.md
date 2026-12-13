# 0027: Drop the tables nothing uses

Status: accepted, December 2026

## Context

Decision 0026 removed admin features but kept their tables, unreachable,
with their data. Four syllabus tables copied from Supabase were never used.
The owner asked to remove them safely.

## Decision

Migration 0092 drops `blog_posts`, `prompt_versions`,
`question_quality_checks`, `question_quality_findings`, `app_errors`,
`platform_branding`, `kb_classes`, `subjects`, `syllabus_sets` and
`syllabus_entries`.

`platform_skills` is emptied, not dropped: `ai_skills.platform_skill_id`
references it, SQLite refuses writes to `ai_skills` when that table is
missing, and rebuilding `ai_skills` would fire `on delete set null` on
`ai_chats.skill_id`. Emptying it nulls every `platform_skill_id`.

Safety: before migrations, the deploy runs `scripts/backup-unused-tables.sh`,
which exports each of these tables that still exists with `wrangler d1
export` and keeps the files as the private `unused-tables-backup` artifact
for 90 days. If the export fails, the deploy stops before any table is
dropped. D1 Time Travel can also restore the database to before the
migration.

## Consequences

- Blog posts once written in the app (D1) are gone from the database; the
  blog is the repo's fact-checked posts (decision 0026). Their rows are in the
  backup artifact.
- A returning feature needs a new table (a new migration).
