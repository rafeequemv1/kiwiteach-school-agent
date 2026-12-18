import type { TenantDb } from '@kiwiteach/db';
import { normalizeQuestionText, readableText } from '@kiwiteach/questions/validate';
import { ApiError } from '../errors';

/**
 * The question store's repository (decision 0028): which database holds an
 * exam's questions, the stored option and answer shapes, image keys, content
 * hashes, and finding exams, papers and chapters. Routes never query the
 * question tables themselves; they call the lib/ modules built on this
 * (pyq-admin, pyq-public, question-import, question-store-admin).
 */

/**
 * The database holding an exam's questions. Today that is the one D1
 * database for every exam. When the store outgrows one database it is split
 * by exam group (medical, engineering, others) and this maps the exam to its
 * shard's binding; callers already pass the exam and use only what this
 * returns.
 */
export function storeFor(db: TenantDb, _exam: string): TenantDb {
  return db;
}

export interface StoredOption {
  label: string;
  text: string;
  image_key?: string;
}

const LETTERS = 'ABCDEFGHIJ';

function parse(json: string | null): unknown {
  try {
    return JSON.parse(json ?? 'null');
  } catch {
    return null;
  }
}

export function storedOptions(json: string | null): StoredOption[] {
  const parsed = parse(json);
  return Array.isArray(parsed)
    ? parsed.map((o, i) => {
        const obj = (o ?? {}) as Partial<StoredOption>;
        return {
          label: String(obj.label ?? LETTERS[i] ?? ''),
          text: String(obj.text ?? ''),
          ...(obj.image_key ? { image_key: String(obj.image_key) } : {}),
        };
      })
    : [];
}

export const optionTexts = (json: string | null) => storedOptions(json).map((o) => o.text);

/** Addresses of the options' pictures, keyed "0", "1", ... by option; null when none has one. */
export function optionImageUrls(json: string | null): Record<string, string> | null {
  const urls: Record<string, string> = {};
  storedOptions(json).forEach((o, i) => {
    if (o.image_key) urls[String(i)] = imageUrl(o.image_key);
  });
  return Object.keys(urls).length > 0 ? urls : null;
}

/** Options from an import or the manager (strings or {label, text, imageKey}). */
export function toStoredOptions(
  options: readonly (string | { label?: string; text: string; imageKey?: string })[],
): StoredOption[] {
  return options.map((o, i) => {
    const label = LETTERS[i] ?? String(i + 1);
    if (typeof o === 'string') return { label, text: normalizeQuestionText(o) };
    return {
      label: o.label || label,
      text: normalizeQuestionText(o.text),
      ...(o.imageKey ? { image_key: o.imageKey } : {}),
    };
  });
}

/** The single correct option, or null (no answer, several, or a number). */
export function answerIndex(json: string | null): number | null {
  const a = parse(json) as { index?: unknown } | null;
  return a && typeof a.index === 'number' ? a.index : null;
}

export const answerLetter = (index: number | null) =>
  index === null ? null : (LETTERS[index] ?? null);

export function imageKeys(json: string | null): string[] {
  const parsed = parse(json);
  return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : [];
}

/**
 * Where an image is served. Images are R2 keys; an outside address entered in
 * the manager stays as it is until the figure import copies it.
 */
export function imageUrl(key: string, origin = ''): string {
  if (/^https?:\/\//i.test(key)) return key;
  if (key.startsWith('/')) return `${origin}${key}`;
  return `${origin}/files/${key}`;
}

/** An address of one of our files becomes its R2 key; others stay as they are. */
export function toImageKey(url: string): string {
  const m = /^(?:https?:\/\/[^/]+)?\/files\/(.+)$/i.exec(url.trim());
  return m?.[1] ? decodeURIComponent(m[1]) : url.trim();
}

/** sha256 of the readable stem and options: the same question typed two ways hashes alike. */
export async function contentHash(stem: string, options: readonly string[]): Promise<string> {
  const text = [stem, ...options].map((s) => readableText(s).toLowerCase()).join('\n');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** An FTS5 query from what a person typed: each word as a quoted prefix. */
export function searchQuery(input: string): string | null {
  const words = readableText(input)
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu);
  return words && words.length > 0
    ? words
        .slice(0, 8)
        .map((w) => `"${w}"*`)
        .join(' ')
    : null;
}

export const unixNow = () => Math.floor(Date.now() / 1000);

export function newPaperId() {
  return crypto.randomUUID();
}

/** An exam by slug, or by name for the manager's free-text "exam" ("NEET" → neet). */
export async function findExam(db: TenantDb, key: string) {
  const k = key.trim().toLowerCase();
  const exam = await db.query
    .selectFrom('exams')
    .select(['id', 'slug', 'name', 'kb_id'])
    .where((eb) =>
      eb.or([
        eb('slug', '=', k),
        eb(eb.fn('lower', ['name']), '=', k),
        eb('slug', '=', k.replace(/[^a-z0-9]+/g, '-')),
      ]),
    )
    .orderBy('sort_order')
    .executeTakeFirst();
  if (!exam) throw new ApiError(404, 'exam_not_found', `No exam called "${key}".`);
  return exam;
}

export interface PaperKey {
  examId: string;
  year: number;
  session: string;
  paperCode: string;
}

/** The paper's id, creating it (with `status`) when it does not exist yet. */
export async function findOrCreatePaper(
  db: TenantDb,
  key: PaperKey,
  status: 'draft' | 'published',
): Promise<string> {
  const find = () =>
    db.query
      .selectFrom('exam_papers')
      .select('id')
      .where('exam_id', '=', key.examId)
      .where('year', '=', key.year)
      .where('session', '=', key.session)
      .where('paper_code', '=', key.paperCode)
      .executeTakeFirst();
  const found = await find();
  if (found) return found.id;
  await db.query
    .insertInto('exam_papers')
    .values({
      id: newPaperId(),
      exam_id: key.examId,
      year: key.year,
      session: key.session,
      paper_code: key.paperCode,
      status,
    })
    .onConflict((oc) => oc.doNothing())
    .execute();
  const made = await find();
  if (!made) throw new ApiError(500, 'internal', 'The paper was not saved.');
  return made.id;
}

/** Chapter ids of an exam's syllabus, by lower-case name. */
export async function syllabusChapters(db: TenantDb, kbId: string | null) {
  if (!kbId) return new Map<string, string>();
  const rows = await db.query
    .selectFrom('chapters')
    .select(['id', 'name'])
    .where('kb_id', '=', kbId)
    .execute();
  return new Map(rows.map((r) => [r.name.trim().toLowerCase(), r.id]));
}

/** The next free question number of a paper. */
export async function nextNumber(db: TenantDb, paperId: string): Promise<number> {
  const row = await db.query
    .selectFrom('paper_questions')
    .select((eb) => eb.fn.max('question_number').as('n'))
    .where('paper_id', '=', paperId)
    .executeTakeFirst();
  return Number(row?.n ?? 0) + 1;
}
