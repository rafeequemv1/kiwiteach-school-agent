import type { Generated } from 'kysely';

/**
 * Written class tests (migration 0091): a short and long answer paper saved
 * as a class test, its questions owned by the test alone. Times are Unix
 * seconds.
 */

export interface ClassTestWrittenQuestionsTable {
  id: string;
  test_id: string;
  school_id: string;
  position: number;
  section: string | null;
  question_text: string;
  marks: number | null;
  answer: string | null;
  created_at: Generated<number>;
}

export interface WrittenTestsDB {
  class_test_written_questions: ClassTestWrittenQuestionsTable;
}

export const WRITTEN_TESTS_COLUMNS = {
  class_test_written_questions: [
    'id',
    'test_id',
    'school_id',
    'position',
    'section',
    'question_text',
    'marks',
    'answer',
    'created_at',
  ],
} as const;
