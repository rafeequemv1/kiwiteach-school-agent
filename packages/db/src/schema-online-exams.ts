import type { Generated } from 'kysely';

/** Online exams (migration 0008). The paper and answer key live in R2, not here. */

export interface OnlineExamsTable {
  id: string;
  school_id: string;
  created_by: string;
  test_id: string | null;
  name: string;
  school_name: string;
  code: string;
  opens_at: number;
  closes_at: number;
  duration_minutes: number;
  marks_correct: number;
  marks_wrong: number;
  shuffle: number;
  results: 'on_submit' | 'after_close';
  question_count: number;
  created_at: Generated<number>;
  /** Migration 0027: retakes and integrity. */
  max_attempts: Generated<number>;
  require_fullscreen: Generated<number>;
  violation_limit: number | null;
  /** Migration 0077: each student's own option order, and the explorer folder. */
  shuffle_options: Generated<number>;
  folder_id: string | null;
}

export interface ExamAttemptsTable {
  exam_id: string;
  user_id: string;
  /** 1 for the first try; retakes count up (migration 0027). */
  attempt_no: Generated<number>;
  school_id: string;
  student_name: string;
  status: 'in_progress' | 'submitted';
  started_at: number;
  deadline: number;
  submitted_at: number | null;
  submitted_by: 'student' | 'time' | 'integrity' | null;
  score: number | null;
  correct_count: number | null;
  wrong_count: number | null;
  unattempted_count: number | null;
  answers: string | null;
  breakdown: string | null;
  fullscreen_exits: number | null;
  tab_switches: number | null;
  clipboard_events: number | null;
}

/** Classes and the roster (migration 0009). */
export interface SchoolClassesTable {
  id: string;
  school_id: string;
  name: string;
  join_code: string;
  created_at: Generated<number>;
}

export interface SchoolStudentsTable {
  id: string;
  school_id: string;
  class_id: string | null;
  name: string;
  roll_number: string | null;
  email: string | null;
  phone: string | null;
  user_id: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface ExamClassesTable {
  exam_id: string;
  class_id: string;
  school_id: string;
}

export interface OnlineExamDB {
  online_exams: OnlineExamsTable;
  exam_attempts: ExamAttemptsTable;
  school_classes: SchoolClassesTable;
  school_students: SchoolStudentsTable;
  exam_classes: ExamClassesTable;
}

export const ONLINE_EXAM_COLUMNS = {
  online_exams: [
    'id',
    'school_id',
    'created_by',
    'test_id',
    'name',
    'school_name',
    'code',
    'opens_at',
    'closes_at',
    'duration_minutes',
    'marks_correct',
    'marks_wrong',
    'shuffle',
    'results',
    'question_count',
    'created_at',
    'max_attempts',
    'require_fullscreen',
    'violation_limit',
    'shuffle_options',
    'folder_id',
  ],
  exam_attempts: [
    'exam_id',
    'user_id',
    'attempt_no',
    'school_id',
    'student_name',
    'status',
    'started_at',
    'deadline',
    'submitted_at',
    'submitted_by',
    'score',
    'correct_count',
    'wrong_count',
    'unattempted_count',
    'answers',
    'breakdown',
    'fullscreen_exits',
    'tab_switches',
    'clipboard_events',
  ],
  school_classes: ['id', 'school_id', 'name', 'join_code', 'created_at'],
  school_students: [
    'id',
    'school_id',
    'class_id',
    'name',
    'roll_number',
    'email',
    'phone',
    'user_id',
    'created_at',
    'updated_at',
  ],
  exam_classes: ['exam_id', 'class_id', 'school_id'],
} as const;
