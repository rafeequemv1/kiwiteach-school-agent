import type { Generated } from 'kysely';

/** Each exam's syllabus by year, and the topics questions test (migration 0101). */

export interface ExamSyllabusesTable {
  id: string;
  exam_id: string;
  year: number;
  title: string;
  source: string;
  source_url: string | null;
  note: string | null;
  /** YYYY-MM-DD: when it was last compared with the official text. */
  checked_on: string | null;
  is_current: Generated<number>;
  created_at: Generated<number>;
}

/** Stable across years; syllabus_year_topics says which years have it. */
export interface SyllabusTopicsTable {
  id: string;
  exam_id: string;
  code: string;
  subject: string;
  unit: string;
  title: string;
  detail: string | null;
  chapter_id: string | null;
  origin: Generated<'official' | 'ncert'>;
  position: Generated<number>;
  created_at: Generated<number>;
}

export interface SyllabusYearTopicsTable {
  syllabus_id: string;
  topic_id: string;
  position: Generated<number>;
}

export interface QuestionTopicsTable {
  question_id: string;
  topic_id: string;
  is_main: Generated<number>;
}

export interface SyllabusDB {
  exam_syllabuses: ExamSyllabusesTable;
  syllabus_topics: SyllabusTopicsTable;
  syllabus_year_topics: SyllabusYearTopicsTable;
  question_topics: QuestionTopicsTable;
}

export const SYLLABUS_COLUMNS = {
  exam_syllabuses: [
    'id',
    'exam_id',
    'year',
    'title',
    'source',
    'source_url',
    'note',
    'checked_on',
    'is_current',
    'created_at',
  ],
  syllabus_topics: [
    'id',
    'exam_id',
    'code',
    'subject',
    'unit',
    'title',
    'detail',
    'chapter_id',
    'origin',
    'position',
    'created_at',
  ],
  syllabus_year_topics: ['syllabus_id', 'topic_id', 'position'],
  question_topics: ['question_id', 'topic_id', 'is_main'],
} as const;
