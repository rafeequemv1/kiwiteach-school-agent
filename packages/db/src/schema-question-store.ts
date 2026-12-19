import type { Generated } from 'kysely';

/**
 * One question store for every exam and source (migration 0094, decision
 * 0028). Times are Unix seconds; JSON columns are JSON text.
 */

export interface ExamsTable {
  id: string;
  slug: string;
  name: string;
  conducting_body: string | null;
  kb_id: string | null;
  sort_order: Generated<number>;
  created_at: Generated<number>;
}

export interface ExamPapersTable {
  id: string;
  exam_id: string;
  year: number;
  session: Generated<string>;
  paper_code: Generated<string>;
  exam_date: string | null;
  language: Generated<string>;
  duration_minutes: number | null;
  total_marks: number | null;
  /** JSON object: {"correct": 4, "wrong": -1, "unattempted": 0}. */
  marking_scheme: string | null;
  source_note: string | null;
  status: Generated<'draft' | 'published'>;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export type QuestionStatus = 'draft' | 'review' | 'verified' | 'retired';

export interface QuestionsTable {
  /** Random UUID. */
  id: string;
  /** The primary exam: every list is scoped by it (shard-ready, decision 0028). */
  exam_id: string;
  subject: string;
  chapter_id: string | null;
  topic: string | null;
  class_level: string | null;
  question_type: Generated<
    'mcq_single' | 'mcq_multi' | 'numeric' | 'assertion_reason' | 'match' | 'statement'
  >;
  content_format: Generated<'latex'>;
  stem: string;
  /** JSON array of {label, text, image_key?}. */
  options: Generated<string>;
  /** JSON object: {index} | {indices} | {value, tolerance?}. */
  answer: string | null;
  explanation: string | null;
  /** JSON array of R2 keys. */
  images: Generated<string>;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  /** Matching questions: {"a": [...], "b": [...]}. */
  match_columns: string | null;
  visual_type: string | null;
  time_to_solve: number | null;
  /** The NCERT chapter and section the question comes from (migration 0098). */
  ncert_source: string | null;
  quality_rating: number | null;
  source: 'pyq' | 'kiwiteach' | 'ai' | 'reference' | 'import';
  status: Generated<QuestionStatus>;
  duplicate_of: string | null;
  retired_at: number | null;
  retired_by: string | null;
  retire_reason: 'wrong' | 'duplicate' | 'out_of_syllabus' | 'other' | null;
  content_hash: string | null;
  /** JSON object: rarely queried provenance. */
  meta: Generated<string>;
  legacy_table: string | null;
  legacy_id: string | null;
  sample_key: Generated<number>;
  /** Kept by the search triggers. */
  fts_rowid: number | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

/** subject, chapter_id, status and created_at are copied from questions by triggers. */
export interface QuestionExamsTable {
  question_id: string;
  exam_id: string;
  subject: Generated<string>;
  chapter_id: Generated<string | null>;
  status: Generated<string>;
  created_at: Generated<number>;
}

export interface QuestionTagsTable {
  question_id: string;
  tag: string;
}

export interface PaperQuestionsTable {
  paper_id: string;
  question_number: number;
  section: string | null;
  question_id: string;
  marks: number | null;
  negative_marks: number | null;
}

/** FTS5 over the readable text; written only by the triggers on questions. */
export interface QuestionsFtsTable {
  question_id: string;
  body: string;
}

export interface QuestionStoreDB {
  exams: ExamsTable;
  exam_papers: ExamPapersTable;
  questions: QuestionsTable;
  question_exams: QuestionExamsTable;
  question_tags: QuestionTagsTable;
  paper_questions: PaperQuestionsTable;
  questions_fts: QuestionsFtsTable;
}

/** Virtual tables: SQLite keeps their shadow tables (<name>_data, ...) itself. */
export const VIRTUAL_TABLES = ['questions_fts'] as const;

export const QUESTION_STORE_COLUMNS = {
  exams: ['id', 'slug', 'name', 'conducting_body', 'kb_id', 'sort_order', 'created_at'],
  exam_papers: [
    'id',
    'exam_id',
    'year',
    'session',
    'paper_code',
    'exam_date',
    'language',
    'duration_minutes',
    'total_marks',
    'marking_scheme',
    'source_note',
    'status',
    'created_at',
    'updated_at',
  ],
  questions: [
    'id',
    'exam_id',
    'subject',
    'chapter_id',
    'topic',
    'class_level',
    'question_type',
    'content_format',
    'stem',
    'options',
    'answer',
    'explanation',
    'images',
    'difficulty',
    'match_columns',
    'visual_type',
    'time_to_solve',
    'quality_rating',
    'source',
    'status',
    'duplicate_of',
    'retired_at',
    'retired_by',
    'retire_reason',
    'content_hash',
    'meta',
    'legacy_table',
    'legacy_id',
    'sample_key',
    'fts_rowid',
    'created_by',
    'created_at',
    'updated_at',
    'ncert_source',
  ],
  question_exams: ['question_id', 'exam_id', 'subject', 'chapter_id', 'status', 'created_at'],
  question_tags: ['question_id', 'tag'],
  paper_questions: [
    'paper_id',
    'question_number',
    'section',
    'question_id',
    'marks',
    'negative_marks',
  ],
  questions_fts: ['question_id', 'body'],
} as const;
