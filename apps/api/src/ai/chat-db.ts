import type { TenantDb } from '@kiwiteach/db';
import type { ChatSummary } from '@kiwiteach/shared';

/** Reads shared by the chat routes. Every query pins the teacher's own user id. */

export const CHAT_COLUMNS = [
  'id',
  'school_id',
  'title',
  'chapter_id',
  'pinned',
  'updated_at',
] as const;

export interface ChatRow {
  id: string;
  school_id: string;
  title: string;
  chapter_id: string | null;
  pinned: number;
  updated_at: number;
}

export const toSummary = (r: ChatRow): ChatSummary => ({
  id: r.id,
  title: r.title,
  chapterId: r.chapter_id,
  pinned: r.pinned === 1,
  updatedAt: r.updated_at,
});

/** The teacher's chat in this school, or undefined. */
export function loadChat(db: TenantDb, userId: string, schoolId: string, chatId: string) {
  return db.query
    .selectFrom('ai_chats')
    .select(CHAT_COLUMNS)
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('id', '=', chatId)
    .executeTakeFirst();
}

/** A question bank chapter the school may use, with its text. */
export function loadChapter(db: TenantDb, schoolId: string, chapterId: string) {
  return db.query
    .selectFrom('school_question_banks as a')
    .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
    .select(['c.id', 'c.name', 'c.subject_name', 'c.raw_text'])
    .where('a.school_id', '=', schoolId)
    .where('c.id', '=', chapterId)
    .executeTakeFirst();
}
