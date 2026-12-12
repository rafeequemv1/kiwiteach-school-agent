import type { ColumnType, Generated } from 'kysely';

/**
 * Question usage and embeddings (migrations 0063, 0064; the quality check's
 * tables are kept but unused).
 * Times are Unix seconds.
 */

export type UsageKind = 'class_test' | 'online_exam' | 'paper';

export interface QuestionUsageTable {
  school_id: string;
  question_id: string;
  kind: UsageKind;
  source_id: string;
  used_at: Generated<number>;
}

export type EmbeddingSource = 'bank' | 'pyq' | 'reference';

export interface QuestionEmbeddingsTable {
  source: EmbeddingSource;
  question_id: string;
  chapter_id: string | null;
  subject_name: string | null;
  model: string;
  dims: number;
  /** Little-endian float32 values. D1 may hand a blob back as an array of bytes. */
  vector: ColumnType<ArrayBuffer | Uint8Array | number[], Uint8Array, Uint8Array>;
  text_hash: string;
  updated_at: Generated<number>;
}

export interface QualityDB {
  question_usage: QuestionUsageTable;
  question_embeddings: QuestionEmbeddingsTable;
}

export const QUALITY_COLUMNS = {
  question_usage: ['school_id', 'question_id', 'kind', 'source_id', 'used_at'],
  question_embeddings: [
    'source',
    'question_id',
    'chapter_id',
    'subject_name',
    'model',
    'dims',
    'vector',
    'text_hash',
    'updated_at',
  ],
} as const;
