import type { Rule } from './guard-rules';

/** Guard rules for operator tools: bulk enrichment, and the onboarding answers. */
export const LAB_RULES: Readonly<Record<string, Rule>> = {
  // Each person's own answers (migration 0100); operators read all of them.
  user_onboarding: { user: ['user_id'], platformRead: ['operator'], keys: ['user_id'] },
  // Bulk AI enrichment's log (migration 0079): operators only.
  question_enrich_log: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'job_id', 'run_id', 'question_id'],
  },
};
