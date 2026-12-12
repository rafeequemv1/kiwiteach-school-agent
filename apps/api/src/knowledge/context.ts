import type { TenantDb } from '@kiwiteach/db';
import type { Bindings } from '../env';
import { ApiError } from '../errors';

/**
 * A chapter's knowledge as AI context (decision 0024): the chapter's own
 * raw text (moved from the old app) and the text read from its files.
 */

const MAX_TOTAL = 200_000;
/** Characters of chapter text sent with one request (about 4,000 tokens). */
export const WINDOW = 16_000;

export async function chapterOf(db: TenantDb, chapterId: string) {
  const ch = await db.query
    .selectFrom('chapters as c')
    .select(['c.id', 'c.kb_id', 'c.name', 'c.subject_name', 'c.class_name', 'c.raw_text'])
    .where('c.id', '=', chapterId)
    .executeTakeFirst();
  if (!ch) throw new ApiError(404, 'chapter_missing', 'Chapter not found.');
  return ch;
}

export async function chapterText(
  env: Bindings,
  db: TenantDb,
  chapter: { id: string; raw_text: string | null },
): Promise<string> {
  const files = await db.query
    .selectFrom('kb_files as f')
    .select('f.text_key')
    .where('f.chapter_id', '=', chapter.id)
    .where('f.status', '=', 'ready')
    .orderBy('f.created_at')
    .limit(20)
    .execute();
  const parts = chapter.raw_text?.trim() ? [chapter.raw_text.trim()] : [];
  let total = parts[0]?.length ?? 0;
  for (const f of files) {
    if (!f.text_key || total >= MAX_TOTAL) break;
    const object = await env.FILES.get(f.text_key);
    if (!object) continue;
    const text = (await object.text()).trim();
    parts.push(text);
    total += text.length;
  }
  return parts.join('\n\n').slice(0, MAX_TOTAL);
}

/**
 * The `index`-th window of the text, wrapping round, so successive requests
 * for a chapter read different parts of it.
 */
export function contextWindow(text: string, index: number, size = WINDOW): string {
  if (text.length <= size) return text;
  const count = Math.ceil(text.length / size);
  const start = (index % count) * size;
  return text.slice(start, start + size);
}
