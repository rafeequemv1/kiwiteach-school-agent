import type { Generated } from 'kysely';
import { MATERIALS_COLUMNS, type MaterialsDB } from './schema-materials';

/** Content tools (migration 0031): each chapter's topics, kept by operators. */
export interface ChapterTopicsTable {
  id: string;
  chapter_id: string;
  name: string;
  position: number;
  created_at: Generated<number>;
}

/** Content tools' tables, with study materials and reference questions (decision 0023). */
export interface ContentToolsDB extends MaterialsDB {
  chapter_topics: ChapterTopicsTable;
}

export const CONTENT_TOOL_COLUMNS = {
  chapter_topics: ['id', 'chapter_id', 'name', 'position', 'created_at'],
  ...MATERIALS_COLUMNS,
} as const;
