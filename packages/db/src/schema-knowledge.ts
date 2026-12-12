import type { Generated } from 'kysely';

/** Knowledge files, prompt sets and AI generation (migrations 0060 to 0062, decision 0024). */

export interface KbFilesTable {
  id: string;
  kb_id: string;
  chapter_id: string;
  file_name: string;
  content_type:
    | 'application/pdf'
    | 'text/plain'
    | 'text/markdown'
    | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    | 'application/msword';
  size_bytes: number;
  file_key: string;
  text_key: string | null;
  text_chars: Generated<number>;
  status: Generated<'pending' | 'ready' | 'failed'>;
  error: string | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface KbPromptSetsTable {
  id: string;
  kb_id: string | null;
  name: string;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface KbPromptVersionsTable {
  id: Generated<number>;
  set_id: string;
  version: number;
  /** JSON object of section key to text. */
  prompts: string;
  status: 'draft' | 'published' | 'archived';
  created_by: string | null;
  created_at: Generated<number>;
  published_at: number | null;
}

export type GenQuestionType = 'mcq' | 'assertion' | 'statements' | 'matching';

export interface KbGenJobsTable {
  id: string;
  kb_id: string;
  question_type: GenQuestionType;
  easy: number;
  medium: number;
  hard: number;
  topic: string | null;
  prompt_set_id: string | null;
  status: Generated<'running' | 'done' | 'cancelled'>;
  lease_until: Generated<number>;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface KbGenItemsTable {
  id: string;
  job_id: string;
  chapter_id: string;
  position: number;
  planned: number;
  attempted: Generated<number>;
  produced: Generated<number>;
  status: Generated<'pending' | 'running' | 'done' | 'failed'>;
  error: string | null;
  updated_at: Generated<number>;
}

export interface KbQuestionDraftsTable {
  id: string;
  job_id: string | null;
  kb_id: string;
  chapter_id: string;
  question_text: string;
  /** JSON array of option texts. */
  options: string;
  correct_index: number | null;
  explanation: string | null;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  question_type: GenQuestionType;
  topic_tag: string | null;
  model: string | null;
  prompt_set_id: string | null;
  prompt_set_name: string | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface KnowledgeDB {
  kb_files: KbFilesTable;
  kb_prompt_sets: KbPromptSetsTable;
  kb_prompt_versions: KbPromptVersionsTable;
  kb_gen_jobs: KbGenJobsTable;
  kb_gen_items: KbGenItemsTable;
  kb_question_drafts: KbQuestionDraftsTable;
}

export const KNOWLEDGE_COLUMNS = {
  kb_files: [
    'id',
    'kb_id',
    'chapter_id',
    'file_name',
    'content_type',
    'size_bytes',
    'file_key',
    'text_key',
    'text_chars',
    'status',
    'error',
    'created_by',
    'created_at',
    'updated_at',
  ],
  kb_prompt_sets: ['id', 'kb_id', 'name', 'created_by', 'created_at', 'updated_at'],
  kb_prompt_versions: [
    'id',
    'set_id',
    'version',
    'prompts',
    'status',
    'created_by',
    'created_at',
    'published_at',
  ],
  kb_gen_jobs: [
    'id',
    'kb_id',
    'question_type',
    'easy',
    'medium',
    'hard',
    'topic',
    'prompt_set_id',
    'status',
    'lease_until',
    'created_by',
    'created_at',
    'updated_at',
  ],
  kb_gen_items: [
    'id',
    'job_id',
    'chapter_id',
    'position',
    'planned',
    'attempted',
    'produced',
    'status',
    'error',
    'updated_at',
  ],
  kb_question_drafts: [
    'id',
    'job_id',
    'kb_id',
    'chapter_id',
    'question_text',
    'options',
    'correct_index',
    'explanation',
    'difficulty',
    'question_type',
    'topic_tag',
    'model',
    'prompt_set_id',
    'prompt_set_name',
    'created_by',
    'created_at',
    'updated_at',
  ],
} as const;
