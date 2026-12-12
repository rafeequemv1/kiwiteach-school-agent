import type { ColumnType, Generated } from 'kysely';

/**
 * Question usage, embeddings and the AI quality check (migrations 0063, 0064).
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

export interface QuestionQualityChecksTable {
  question_id: string;
  chapter_id: string | null;
  text_hash: string;
  issues: Generated<number>;
  checked_by: string | null;
  checked_at: Generated<number>;
}

export type QualityCategory = 'answer' | 'ambiguity' | 'formatting' | 'syllabus' | 'other';

export interface QuestionQualityFindingsTable {
  id: string;
  question_id: string;
  chapter_id: string | null;
  category: QualityCategory;
  severity: 'low' | 'medium' | 'high';
  note: string;
  status: Generated<'open' | 'fixed' | 'dismissed'>;
  created_at: Generated<number>;
  resolved_by: string | null;
  resolved_at: number | null;
}

export interface QualityDB {
  question_usage: QuestionUsageTable;
  question_embeddings: QuestionEmbeddingsTable;
  question_quality_checks: QuestionQualityChecksTable;
  question_quality_findings: QuestionQualityFindingsTable;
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
  question_quality_checks: [
    'question_id',
    'chapter_id',
    'text_hash',
    'issues',
    'checked_by',
    'checked_at',
  ],
  question_quality_findings: [
    'id',
    'question_id',
    'chapter_id',
    'category',
    'severity',
    'note',
    'status',
    'created_at',
    'resolved_by',
    'resolved_at',
  ],
} as const;
