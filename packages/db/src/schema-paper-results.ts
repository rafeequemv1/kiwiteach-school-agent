import type { Generated } from 'kysely';

/** Results of printed class tests from their OMR sheets (migration 0040, decision 0020). */

export interface PaperResultSettingsTable {
  test_id: string;
  school_id: string;
  class_id: string | null;
  marks_correct: number;
  marks_wrong: number;
  marks_blank: number;
  updated_at: Generated<number>;
}

export interface PaperResultsTable {
  id: string;
  test_id: string;
  school_id: string;
  student_id: string | null;
  roll_number: string;
  set_code: 'A' | 'B' | 'C' | 'D' | null;
  /** One character per printed question: A-D, '-' blank, '*' several marks. */
  answers: string;
  source: 'csv' | 'scan' | 'manual';
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  blank_count: number;
  multi_count: number;
  /** JSON: subject name -> { correct, wrong, unattempted }. */
  breakdown: string;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface PaperResultsDB {
  paper_result_settings: PaperResultSettingsTable;
  paper_results: PaperResultsTable;
}

export const PAPER_RESULTS_COLUMNS = {
  paper_result_settings: [
    'test_id',
    'school_id',
    'class_id',
    'marks_correct',
    'marks_wrong',
    'marks_blank',
    'updated_at',
  ],
  paper_results: [
    'id',
    'test_id',
    'school_id',
    'student_id',
    'roll_number',
    'set_code',
    'answers',
    'source',
    'score',
    'max_score',
    'correct_count',
    'wrong_count',
    'blank_count',
    'multi_count',
    'breakdown',
    'created_by',
    'created_at',
    'updated_at',
  ],
} as const;
