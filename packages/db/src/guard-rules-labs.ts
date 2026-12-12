import type { Rule } from './guard-rules';

/** Guard rules for operator tools: bulk enrichment. */
export const LAB_RULES: Readonly<Record<string, Rule>> = {
  // Bulk AI enrichment's log (migration 0079): operators only.
  question_enrich_log: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'job_id', 'run_id', 'question_id'],
  },
};
