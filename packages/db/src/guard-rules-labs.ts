import type { Rule } from './guard-rules';

/** Operators read it; nobody writes it through the API. */
const OPERATOR_READ: Rule = { readOnly: true, platformRead: ['operator'], keys: [] };

/** Guard rules for operator tools: bulk enrichment, onboarding answers and exam syllabuses. */
export const LAB_RULES: Readonly<Record<string, Rule>> = {
  // Each person's own answers (migration 0100); operators read all of them.
  user_onboarding: { user: ['user_id'], platformRead: ['operator'], keys: ['user_id'] },
  // Each exam's syllabus by year (migration 0101), loaded outside the API.
  exam_syllabuses: OPERATOR_READ,
  syllabus_topics: OPERATOR_READ,
  syllabus_year_topics: OPERATOR_READ,
  question_topics: OPERATOR_READ,
  // Bulk AI enrichment's log (migration 0079): operators only.
  question_enrich_log: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'job_id', 'run_id', 'question_id'],
  },
};
