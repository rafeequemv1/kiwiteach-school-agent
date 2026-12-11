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
}

export interface ExamAttemptsTable {
  exam_id: string;
  user_id: string;
  school_id: string;
  student_name: string;
  status: 'in_progress' | 'submitted';
  started_at: number;
  deadline: number;
  submitted_at: number | null;
  submitted_by: 'student' | 'time' | null;
  score: number | null;
  correct_count: number | null;
  wrong_count: number | null;
  unattempted_count: number | null;
  answers: string | null;
}

export interface OnlineExamDB {
  online_exams: OnlineExamsTable;
  exam_attempts: ExamAttemptsTable;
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
  ],
  exam_attempts: [
    'exam_id',
    'user_id',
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
  ],
} as const;
