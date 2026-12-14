import type { Generated } from 'kysely';
import { ACCESS_COLUMNS, type AccessDB } from './schema-access';
import { AI_FILES_COLUMNS, type AiFilesDB } from './schema-ai-files';
import { AI_OUTPUTS_COLUMNS, type AiOutputsDB } from './schema-ai-outputs';
import { FIGURES_COLUMNS, type FiguresDB } from './schema-figures';
import { KNOWLEDGE_COLUMNS, type KnowledgeDB } from './schema-knowledge';
import { PEOPLE_COLUMNS, type PeopleDB } from './schema-people';

export type { PeopleAuthDB } from './schema-people';

import { QUALITY_COLUMNS, type QualityDB } from './schema-quality';
import { QUESTION_STORE_COLUMNS, type QuestionStoreDB } from './schema-question-store';
import { QUESTIONS_COLUMNS, type QuestionsDB } from './schema-questions';
import { WRITTEN_TESTS_COLUMNS, type WrittenTestsDB } from './schema-written-tests';

/**
 * KiwiTeach's own settings (migrations 0050 to 0052, decision 0021). Times are
 * Unix seconds. (platform_branding was dropped in migration 0092.)
 */

export interface PlatformAiSettingsTable {
  slot: 'chat' | 'agent' | 'assist';
  model: string;
  updated_by: string | null;
  updated_at: Generated<number>;
}

export interface PlatformAuditLogTable {
  id: Generated<number>;
  actor_id: string | null;
  action: string;
  target: string | null;
  meta: string | null;
  request_id: string | null;
  created_at: Generated<number>;
}

/**
 * Operator-run tables: knowledge, people, embeddings and enrichment,
 * plus the AI chat's saved outputs and MCP servers, access tokens and
 * business owners, written class tests, and the question store
 * (schema-*.ts).
 */
export interface PlatformDB
  extends KnowledgeDB,
    PeopleDB,
    QualityDB,
    AiOutputsDB,
    AccessDB,
    AiFilesDB,
    QuestionsDB,
    FiguresDB,
    WrittenTestsDB,
    QuestionStoreDB {
  platform_ai_settings: PlatformAiSettingsTable;
  platform_audit_log: PlatformAuditLogTable;
}

export const PLATFORM_COLUMNS = {
  ...KNOWLEDGE_COLUMNS,
  ...PEOPLE_COLUMNS,
  ...QUALITY_COLUMNS,
  ...AI_OUTPUTS_COLUMNS,
  ...ACCESS_COLUMNS,
  ...AI_FILES_COLUMNS,
  ...QUESTIONS_COLUMNS,
  ...FIGURES_COLUMNS,
  ...WRITTEN_TESTS_COLUMNS,
  ...QUESTION_STORE_COLUMNS,
  platform_ai_settings: ['slot', 'model', 'updated_by', 'updated_at'],
  platform_audit_log: ['id', 'actor_id', 'action', 'target', 'meta', 'request_id', 'created_at'],
} as const;
