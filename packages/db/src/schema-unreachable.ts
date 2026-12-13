/**
 * Tables the API cannot reach (no rule, no types). Migration 0092 dropped the
 * other unused tables (decision 0027); platform_skills stays, empty, because
 * ai_skills.platform_skill_id still references it and SQLite refuses writes
 * to ai_skills without it.
 */
export const UNREACHABLE_TABLES = ['platform_skills'] as const;
