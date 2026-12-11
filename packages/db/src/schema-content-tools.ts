import type { Generated } from 'kysely';

/** Content tools (migration 0031): each chapter's topics, kept by operators. */
export interface ChapterTopicsTable {
  id: string;
  chapter_id: string;
  name: string;
  position: number;
  created_at: Generated<number>;
}

export interface ContentToolsDB {
  chapter_topics: ChapterTopicsTable;
}

export const CONTENT_TOOL_COLUMNS = {
  chapter_topics: ['id', 'chapter_id', 'name', 'position', 'created_at'],
} as const;
