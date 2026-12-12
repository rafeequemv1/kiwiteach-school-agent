import type { Generated } from 'kysely';

/**
 * Files in the teacher AI chat, the questions it drafts from them, and the
 * school's own questions with the class tests that use them (migration
 * 0074; chapter drafts 0084). Times are Unix seconds.
 */

export interface AiAttachmentsTable {
  id: string;
  school_id: string;
  user_id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  file_key: string;
  /** The text read from the file, capped. */
  text: Generated<string>;
  status: Generated<'ready' | 'failed'>;
  error: string | null;
  created_at: Generated<number>;
}

export interface AiQuestionDraftsTable {
  id: string;
  school_id: string;
  user_id: string;
  chat_id: string | null;
  attachment_id: string | null;
  title: string;
  /** JSON array of DraftedQuestion. */
  questions: string;
  created_at: Generated<number>;
  /** Migration 0084: drafts written from chapters' text, made in chunks. */
  kind: Generated<'file' | 'chapters'>;
  status: Generated<'generating' | 'ready' | 'failed'>;
  /** JSON: what was asked (chapters, count, difficulty, kinds, focus). */
  spec: string | null;
  error: string | null;
  attempts: Generated<number>;
  lease_until: Generated<number>;
  updated_at: Generated<number>;
}

export interface SchoolQuestionsTable {
  id: string;
  school_id: string;
  created_by: string | null;
  question_text: string;
  /** JSON array of strings. */
  options: string;
  correct_index: number | null;
  explanation: string | null;
  difficulty: 'Easy' | 'Medium' | 'Hard' | null;
  topic_tag: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  source: Generated<'manual' | 'ai_file' | 'ai_chapter'>;
  attachment_id: string | null;
  created_at: Generated<number>;
  /** Migration 0084: the chapter an ai_chapter question was written from. */
  chapter_id: string | null;
  stem_hash: string | null;
}

export interface ClassTestOwnQuestionsTable {
  test_id: string;
  school_id: string;
  question_id: string;
  position: number;
}

export interface AiFilesDB {
  ai_attachments: AiAttachmentsTable;
  ai_question_drafts: AiQuestionDraftsTable;
  school_questions: SchoolQuestionsTable;
  class_test_own_questions: ClassTestOwnQuestionsTable;
}

export const AI_FILES_COLUMNS = {
  ai_attachments: [
    'id',
    'school_id',
    'user_id',
    'file_name',
    'content_type',
    'size_bytes',
    'file_key',
    'text',
    'status',
    'error',
    'created_at',
  ],
  ai_question_drafts: [
    'id',
    'school_id',
    'user_id',
    'chat_id',
    'attachment_id',
    'title',
    'questions',
    'created_at',
    'kind',
    'status',
    'spec',
    'error',
    'attempts',
    'lease_until',
    'updated_at',
  ],
  school_questions: [
    'id',
    'school_id',
    'created_by',
    'question_text',
    'options',
    'correct_index',
    'explanation',
    'difficulty',
    'topic_tag',
    'subject_name',
    'chapter_name',
    'source',
    'attachment_id',
    'created_at',
    'chapter_id',
    'stem_hash',
  ],
  class_test_own_questions: ['test_id', 'school_id', 'question_id', 'position'],
} as const;
