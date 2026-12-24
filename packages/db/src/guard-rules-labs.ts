import type { Rule } from './guard-rules';

/** Operators read it; nobody writes it through the API. */
const OPERATOR_READ: Rule = { readOnly: true, platformRead: ['operator'], keys: [] };

/** Guard rules for operator tools: bulk enrichment, onboarding answers, AI chats, test history and exam syllabuses. */
export const LAB_RULES: Readonly<Record<string, Rule>> = {
  // Each person's own answers (migration 0100); operators read all of them.
  user_onboarding: { user: ['user_id'], platformRead: ['operator'], keys: ['user_id'] },
  // AI chats are private to the teacher who started them, even within a school.
  // Operators may read them (Admin > Users > AI chats, decision 0029), never write.
  ai_chats: {
    user: ['user_id'],
    platformRead: ['operator'],
    keys: ['id', 'user_id', 'school_id'],
  },
  ai_messages: {
    user: ['user_id'],
    platformRead: ['operator'],
    keys: ['id', 'chat_id', 'user_id'],
  },
  // Every test a person took (migration 0102); operators read all of them.
  test_attempts: { user: ['user_id'], platformRead: ['operator'], keys: ['id', 'user_id'] },
  // Problems people flag on questions (migration 0103); operators settle them.
  question_user_flags: {
    user: ['user_id'],
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'question_id', 'user_id'],
  },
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
