import type { Generated } from 'kysely';

/** Study materials and reference questions (migrations 0055, 0056; decision 0023). */
export interface StudyMaterialsTable {
  id: string;
  kb_id: string;
  chapter_id: string | null;
  kind: 'pdf' | 'image' | 'link' | 'note';
  title: string;
  description: string | null;
  file_key: string | null;
  file_name: string | null;
  content_type: string | null;
  size_bytes: number | null;
  url: string | null;
  body: string | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface ReferenceQuestionsTable {
  id: string;
  kb_id: string | null;
  chapter_id: string | null;
  question_text: string;
  /** JSON array of option texts. */
  options: Generated<string>;
  correct_index: number | null;
  explanation: string | null;
  question_type: Generated<'mcq' | 'assertion' | 'statements' | 'matching'>;
  difficulty: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  exam: string | null;
  year: number | null;
  paper_code: string | null;
  source_number: string | null;
  source_name: string | null;
  import_format: string;
  image_url: string | null;
  stem_hash: string;
  promoted_question_id: string | null;
  promoted_at: number | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface MaterialsDB {
  study_materials: StudyMaterialsTable;
  reference_questions: ReferenceQuestionsTable;
}

export const MATERIALS_COLUMNS = {
  study_materials: [
    'id',
    'kb_id',
    'chapter_id',
    'kind',
    'title',
    'description',
    'file_key',
    'file_name',
    'content_type',
    'size_bytes',
    'url',
    'body',
    'created_by',
    'created_at',
    'updated_at',
  ],
  reference_questions: [
    'id',
    'kb_id',
    'chapter_id',
    'question_text',
    'options',
    'correct_index',
    'explanation',
    'question_type',
    'difficulty',
    'subject_name',
    'chapter_name',
    'topic_tag',
    'exam',
    'year',
    'paper_code',
    'source_number',
    'source_name',
    'import_format',
    'image_url',
    'stem_hash',
    'promoted_question_id',
    'promoted_at',
    'created_by',
    'created_at',
    'updated_at',
  ],
} as const;
