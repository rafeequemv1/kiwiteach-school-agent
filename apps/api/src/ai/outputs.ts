import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { ChartSpec, SavedKind, SavedOutputSummary } from '@kiwiteach/shared';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';

/**
 * Saved outputs of the AI chat (migration 0067): slide decks, mind maps and
 * charts, private to the teacher in one school. A body up to INLINE_CHARS
 * stays in the row; a longer one goes to R2 (FILES) under ai-outputs/.
 */

export const INLINE_CHARS = 32_000;

export const OUTPUT_COLUMNS = [
  'id',
  'kind',
  'title',
  'chat_id',
  'body',
  'r2_key',
  'bytes',
  'created_at',
  'updated_at',
] as const;

export interface OutputRow {
  id: string;
  kind: SavedKind;
  title: string;
  chat_id: string | null;
  body: string | null;
  r2_key: string | null;
  bytes: number;
  created_at: number;
  updated_at: number;
}

export const toOutputSummary = (r: OutputRow): SavedOutputSummary => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  chatId: r.chat_id,
  bytes: r.bytes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const r2Key = (schoolId: string, userId: string, id: string, version: number) =>
  `ai-outputs/${schoolId}/${userId}/${id}-${version}.txt`;

/** Where a body goes: the row (body) or R2 (key, written here). */
export async function placeBody(
  env: Bindings,
  ids: { schoolId: string; userId: string; id: string },
  body: string,
): Promise<{ body: string | null; r2_key: string | null; bytes: number }> {
  const bytes = new TextEncoder().encode(body).byteLength;
  if (body.length <= INLINE_CHARS) return { body, r2_key: null, bytes };
  const key = r2Key(ids.schoolId, ids.userId, ids.id, Date.now());
  await env.FILES.put(key, body, { httpMetadata: { contentType: 'text/plain; charset=utf-8' } });
  return { body: null, r2_key: key, bytes };
}

/** A saved output's body, from its row or R2. */
export async function bodyOf(env: Bindings, row: OutputRow): Promise<string> {
  if (row.body !== null) return row.body;
  const object = row.r2_key ? await env.FILES.get(row.r2_key) : null;
  if (!object) throw new ApiError(404, 'output_not_found', 'That saved item is missing.');
  return object.text();
}

export function loadOutput(db: TenantDb, userId: string, schoolId: string, id: string) {
  return db.query
    .selectFrom('ai_saved_outputs')
    .select(OUTPUT_COLUMNS)
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('id', '=', id)
    .executeTakeFirst();
}

export async function insertOutput(
  env: Bindings,
  db: TenantDb,
  o: {
    schoolId: string;
    userId: string;
    chatId: string | null;
    kind: SavedKind;
    title: string;
    body: string;
  },
): Promise<OutputRow> {
  const id = crypto.randomUUID();
  const placed = await placeBody(env, { schoolId: o.schoolId, userId: o.userId, id }, o.body);
  try {
    return await db.query
      .insertInto('ai_saved_outputs')
      .values({
        id,
        school_id: o.schoolId,
        user_id: o.userId,
        chat_id: o.chatId,
        kind: o.kind,
        title: o.title.slice(0, 200) || 'Untitled',
        ...placed,
      })
      .returning(OUTPUT_COLUMNS)
      .executeTakeFirstOrThrow();
  } catch (err) {
    if (placed.r2_key) await env.FILES.delete(placed.r2_key);
    if (constraintOf(err)?.detail === 'saved_output_limit') {
      throw new ApiError(409, 'saved_output_limit', 'You can keep up to 500 saved items.');
    }
    throw err;
  }
}

/** The last slides and mind map block in an answer (the fence language as models write it). */
export function madeBlocks(text: string): { kind: 'slides' | 'mindmap'; body: string }[] {
  const found = new Map<'slides' | 'mindmap', string>();
  for (const m of text.matchAll(/```([^\n`]*)\n([\s\S]*?)```/g)) {
    const lang =
      (m[1] ?? '')
        .trim()
        .split(/\s+/)[0]
        ?.toLowerCase()
        .replace(/[\s_-]/g, '') ?? '';
    const kind =
      lang === 'slides' || lang === 'slide' ? 'slides' : lang === 'mindmap' ? 'mindmap' : null;
    const body = (m[2] ?? '').trim();
    if (kind && body) found.set(kind, body);
  }
  return [...found].map(([kind, body]) => ({ kind, body }));
}

/** A block's title: a deck's first heading, a mind map's top item. */
export function titleOf(kind: 'slides' | 'mindmap', body: string): string {
  const line =
    kind === 'slides'
      ? /^\s*#{1,3}\s+(.+)$/m.exec(body)?.[1]
      : /^\s*[-*•]\s+(.+)$/m.exec(body)?.[1];
  const title = (line ?? '').replace(/\$/g, '').trim();
  return title || (kind === 'slides' ? 'Slides' : 'Mind map');
}

/**
 * Keeps what an answer made: its slide deck, mind map and charts. Never
 * throws; a failure is logged and the answer is still saved.
 */
export async function keepOutputs(
  env: Bindings,
  db: TenantDb,
  ids: { schoolId: string; userId: string; chatId: string; requestId: string },
  text: string,
  charts: ChartSpec[],
): Promise<number> {
  const items = [
    ...madeBlocks(text).map((b) => ({
      kind: b.kind,
      title: titleOf(b.kind, b.body),
      body: b.body,
    })),
    ...charts.map((c) => ({ kind: 'chart' as const, title: c.title, body: JSON.stringify(c) })),
  ];
  let kept = 0;
  for (const item of items) {
    try {
      await insertOutput(env, db, { ...ids, ...item });
      kept++;
    } catch (err) {
      log('error', 'ai chat could not keep an output', {
        ...errorFields(err),
        requestId: ids.requestId,
      });
    }
  }
  return kept;
}
