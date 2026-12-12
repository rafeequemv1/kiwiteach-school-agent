/**
 * Tables the API cannot reach (no rule, no types). The syllabus tables came
 * from Supabase and are not used yet. The others belonged to admin features
 * that were removed; their data is kept, so the tables stay (migrations are
 * append-only): blog posts (decision 0022), the prompt overrides (0021), the
 * quality check, the DB assistant's error log, the platform skills catalog and
 * the platform branding (decision 0026: the app uses its built-in name, colours
 * and logo).
 */
export const UNREACHABLE_TABLES = [
  'kb_classes',
  'subjects',
  'syllabus_sets',
  'syllabus_entries',
  'blog_posts',
  'prompt_versions',
  'question_quality_checks',
  'question_quality_findings',
  'app_errors',
  'platform_skills',
  'platform_branding',
] as const;
