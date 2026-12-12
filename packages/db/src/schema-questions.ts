import type { Generated } from 'kysely';

/** Bulk AI enrichment's log of what it wrote (migration 0079). Times are Unix seconds. */

export type EnrichLogField =
  | 'difficulty'
  | 'topic'
  | 'answer'
  | 'explanation'
  | 'rating'
  | 'time'
  | 'none';

export interface QuestionEnrichLogTable {
  id: string;
  job_id: string;
  run_id: string;
  question_id: string;
  field: EnrichLogField;
  value: string | null;
  created_by: string | null;
  created_at: Generated<number>;
}

export interface QuestionsDB {
  question_enrich_log: QuestionEnrichLogTable;
}

export const QUESTIONS_COLUMNS = {
  question_enrich_log: [
    'id',
    'job_id',
    'run_id',
    'question_id',
    'field',
    'value',
    'created_by',
    'created_at',
  ],
} as const;
