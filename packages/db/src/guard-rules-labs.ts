import type { Rule } from './guard-rules';

/** Guard rules for operator tools: quality checks, enrichment, errors and platform skills. */
export const LAB_RULES: Readonly<Record<string, Rule>> = {
  question_quality_checks: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['question_id'],
  },
  question_quality_findings: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'question_id'],
  },
  // Bulk AI enrichment's log (migration 0079): operators only.
  question_enrich_log: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'job_id', 'run_id', 'question_id'],
  },
  // A signed-in user's failed request records itself; operators read them all (DB assistant).
  app_errors: { user: ['user_id'], platformRead: ['operator'], keys: ['id', 'user_id'] },
  // Platform AI skills: every teacher reads the enabled ones; only operators write them.
  platform_skills: {
    visibleWhen: { column: 'status', values: ['enabled'] },
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id'],
  },
};
