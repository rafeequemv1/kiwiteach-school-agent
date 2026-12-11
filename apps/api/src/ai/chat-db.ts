import type { TenantDb } from '@kiwiteach/db';
import { type ChatSummary, MessageMeta } from '@kiwiteach/shared';

/** Reads shared by the chat routes. Every query pins the teacher's own user id. */

export const CHAT_COLUMNS = [
  'id',
  'school_id',
  'title',
  'chapter_id',
  'pinned',
  'skill_id',
  'updated_at',
] as const;

export interface ChatRow {
  id: string;
  school_id: string;
  title: string;
  chapter_id: string | null;
  pinned: number;
  skill_id: string | null;
  updated_at: number;
}

export const toSummary = (r: ChatRow): ChatSummary => ({
  id: r.id,
  title: r.title,
  chapterId: r.chapter_id,
  pinned: r.pinned === 1,
  skillId: r.skill_id,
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

/** Most memories put in front of the model, newest first. */
const PROMPT_MEMORIES = 30;

/** The teacher's skill (if it is theirs) and their memories, for the prompt. */
export async function loadPersonal(db: TenantDb, userId: string, skillId: string | null) {
  const [skill, memories] = await Promise.all([
    skillId
      ? db.query
          .selectFrom('ai_skills')
          .select(['id', 'name', 'instructions'])
          .where('user_id', '=', userId)
          .where('id', '=', skillId)
          .executeTakeFirst()
      : undefined,
    db.query
      .selectFrom('ai_memories')
      .select('content')
      .where('user_id', '=', userId)
      .orderBy('id', 'desc')
      .limit(PROMPT_MEMORIES)
      .execute(),
  ]);
  return { skill: skill ?? null, memories: memories.map((m) => m.content).reverse() };
}

/** A saved answer's tool steps and approval cards, or null if unreadable. */
export function readMeta(text: string | null): MessageMeta | null {
  if (!text) return null;
  try {
    const parsed = MessageMeta.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
