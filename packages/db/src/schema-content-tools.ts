import type { Generated } from 'kysely';
import { MATERIALS_COLUMNS, type MaterialsDB } from './schema-materials';
import { SYLLABUS_COLUMNS, type SyllabusDB } from './schema-syllabus';

/** Content tools (migration 0031): each chapter's topics, kept by operators. */
export interface ChapterTopicsTable {
  id: string;
  chapter_id: string;
  name: string;
  position: number;
  created_at: Generated<number>;
}

/** The concept map of each chapter (migration 0099). */
export interface ChapterConceptsTable {
  id: string;
  chapter_id: string;
  code: string;
  section: string | null;
  concept: string;
  kind: string | null;
  weight: Generated<number>;
  position: number;
  skipped: Generated<number>;
  note: string | null;
  created_at: Generated<number>;
}

/** Content tools' tables, with study materials (decision 0023) and the exams' syllabuses. */
export interface ContentToolsDB extends MaterialsDB, SyllabusDB {
  chapter_topics: ChapterTopicsTable;
  chapter_concepts: ChapterConceptsTable;
}

export const CONTENT_TOOL_COLUMNS = {
  chapter_topics: ['id', 'chapter_id', 'name', 'position', 'created_at'],
  chapter_concepts: [
    'id',
    'chapter_id',
    'code',
    'section',
    'concept',
    'kind',
    'weight',
    'position',
    'skipped',
    'note',
    'created_at',
  ],
  ...MATERIALS_COLUMNS,
  ...SYLLABUS_COLUMNS,
} as const;
