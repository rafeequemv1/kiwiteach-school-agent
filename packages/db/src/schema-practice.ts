import type { Generated } from 'kysely';

/** Self-practice, syllabus exclusions and report notes (migrations 0028, 0029). */

export interface PracticeSessionsTable {
  id: string;
  school_id: string;
  user_id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | null;
  feedback: 'instant' | 'end';
  question_ids: string;
  question_count: number;
  status: 'in_progress' | 'submitted';
  answers: string | null;
  correct_count: number | null;
  wrong_count: number | null;
  unattempted_count: number | null;
  created_at: Generated<number>;
  submitted_at: number | null;
}

export interface SyllabusExclusionsTable {
  id: string;
  school_id: string;
  class_id: string | null;
  chapter_id: string;
  topic: string | null;
  created_by: string | null;
  created_at: Generated<number>;
}

export interface ReportNotesTable {
  school_id: string;
  student_id: string;
  body: string;
  updated_by: string | null;
  updated_at: Generated<number>;
}

export interface PracticeDB {
  practice_sessions: PracticeSessionsTable;
  syllabus_exclusions: SyllabusExclusionsTable;
  report_notes: ReportNotesTable;
}

export const PRACTICE_COLUMNS = {
  practice_sessions: [
    'id',
    'school_id',
    'user_id',
    'title',
    'difficulty',
    'feedback',
    'question_ids',
    'question_count',
    'status',
    'answers',
    'correct_count',
    'wrong_count',
    'unattempted_count',
    'created_at',
    'submitted_at',
  ],
  syllabus_exclusions: [
    'id',
    'school_id',
    'class_id',
    'chapter_id',
    'topic',
    'created_by',
    'created_at',
  ],
  report_notes: ['school_id', 'student_id', 'body', 'updated_by', 'updated_at'],
} as const;
