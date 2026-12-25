import type { TenantDb } from '@kiwiteach/db';
import { normalizeSubject, type QuestionKind, type QuestionVisual } from '@kiwiteach/shared';
import { sql } from 'kysely';
import {
  answerIndex,
  imageKeys,
  imageUrl,
  type StoredOption,
  storedOptions,
  toImageKey,
} from './question-store';

/**
 * Bank questions (KiwiTeach's and AI questions, decision 0028 phase 2) live in
 * the question store's `questions` table, read as `questions as q`. This maps
 * the store's columns to the shapes the API already sends (questionText,
 * options as strings, correctIndex, figureUrl, stemImageUrls, ...) and back,
 * so routes keep their responses while reading and writing the store.
 */

/** Columns every bank-shaped answer is made from. */
export const STORE_QUESTION_COLUMNS = [
  'q.id',
  'q.chapter_id',
  'q.question_type',
  'q.difficulty',
  'q.stem',
  'q.options',
  'q.answer',
  'q.explanation',
  'q.topic',
  'q.images',
  'q.match_columns',
  'q.meta',
  'q.visual_type',
  'q.created_at',
] as const;

export interface StoreQuestionRow {
  id: string;
  chapter_id: string | null;
  question_type: string;
  difficulty: string | null;
  stem: string;
  options: string;
  answer: string | null;
  explanation: string | null;
  topic: string | null;
  images: string;
  match_columns: string | null;
  meta: string;
  visual_type?: string | null;
}

/** What schools see: questions an operator or reviewer finished. */
export const LIVE_STATUS = 'verified' as const;

export type StoreDifficulty = 'easy' | 'medium' | 'hard';
export type BankDifficulty = 'Easy' | 'Medium' | 'Hard';

/** "Easy" (the API's spelling) → "easy" (the store's). */
export function toStoreDifficulty(d: string | null | undefined): StoreDifficulty | null {
  const s = d?.trim().toLowerCase();
  return s === 'easy' || s === 'medium' || s === 'hard' ? s : null;
}

/** "easy" → "Easy". */
export function fromStoreDifficulty(d: string | null | undefined): BankDifficulty | null {
  const s = toStoreDifficulty(d);
  return s ? ((s[0]?.toUpperCase() + s.slice(1)) as BankDifficulty) : null;
}

export type StoreQuestionType =
  | 'mcq_single'
  | 'mcq_multi'
  | 'numeric'
  | 'assertion_reason'
  | 'match'
  | 'statement';

const STORE_TYPES: Record<Exclude<QuestionKind, 'other'>, StoreQuestionType> = {
  mcq: 'mcq_single',
  assertion: 'assertion_reason',
  matching: 'match',
  statements: 'statement',
  numeric: 'numeric',
  multi: 'mcq_multi',
};

/** The store's type for an API kind (mcq, assertion, matching, ...). */
export const storeType = (kind: Exclude<QuestionKind, 'other'>) => STORE_TYPES[kind];

/** The store's type for any older spelling (drafts: mcq, assertion, statements, matching). */
export function storeTypeOf(raw: string | null | undefined): StoreQuestionType {
  const s = (raw ?? '').toLowerCase();
  if (s.startsWith('assertion') || s === 'reasoning') return 'assertion_reason';
  if (s.startsWith('match')) return 'match';
  if (s.startsWith('statement')) return 'statement';
  if (s === 'mcq_multi' || s === 'numeric') return s;
  return 'mcq_single';
}

/** SQL: the question has a figure or picture options (on `questions as q`). */
export const hasFigureSql = sql<boolean>`(q.images <> '[]' or q.options like '%"image_key"%')`;

/** SQL: the question's pictures are where `visual` says (on `questions as q`). */
export const visualSql = (visual: QuestionVisual) =>
  ({
    figure: sql<boolean>`(q.images <> '[]')`,
    options: sql<boolean>`(q.images = '[]' and q.options like '%"image_key"%')`,
    text: sql<boolean>`(q.images = '[]' and q.options not like '%"image_key"%')`,
  })[visual];

/**
 * SQL: the question is within today's syllabus (on `questions as q`). Past-paper
 * questions on removed topics stay in the bank to browse and pick by hand, but
 * nothing chosen automatically (tests, practice, the assistant) uses them.
 */
export const currentSyllabusSql = sql<boolean>`(json_extract(q.meta, '$.syllabus') is not 'old')`;

/** SQL: one value of the question's `meta` (on `questions as q`). */
export const metaSql = (key: string) => sql<string | null>`json_extract(q.meta, ${`$.${key}`})`;

/** Questions of one batch: anything not marked regular is a repeater question (as the old app). */
export function batchSql(batch: 'repeater' | 'regular') {
  return batch === 'regular'
    ? sql<boolean>`lower(coalesce(json_extract(q.meta, '$.student_batch'), '')) = 'regular'`
    : sql<boolean>`lower(coalesce(json_extract(q.meta, '$.student_batch'), '')) <> 'regular'`;
}

function parse(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : String(x ?? ''))) : null;

export function metaOf(text: string | null): Record<string, unknown> {
  const m = parse(text);
  return m && typeof m === 'object' && !Array.isArray(m) ? (m as Record<string, unknown>) : {};
}

/** A stored question in the old bank's terms (the shapes the API and web already use). */
export function bankView(r: StoreQuestionRow) {
  const options = storedOptions(r.options);
  const images = imageKeys(r.images);
  const stemImageUrls: Record<string, string> = {};
  images.forEach((k, i) => {
    stemImageUrls[String(i)] = imageUrl(k);
  });
  const optionImageUrls: Record<string, string> = {};
  options.forEach((o, i) => {
    if (o.image_key) optionImageUrls[String(i)] = imageUrl(o.image_key);
  });
  const columns = parse(r.match_columns) as { a?: unknown; b?: unknown } | null;
  const answer = parse(r.answer) as { matches?: unknown } | null;
  const meta = metaOf(r.meta);
  return {
    id: r.id,
    chapterId: r.chapter_id,
    questionType: r.question_type,
    difficulty: fromStoreDifficulty(r.difficulty),
    questionText: r.stem,
    options: options.map((o) => o.text),
    correctIndex: answerIndex(r.answer),
    explanation: r.explanation,
    topicTag: r.topic,
    figureUrl: stemImageUrls['0'] ?? null,
    stemImageUrls,
    optionImageUrls,
    figureLayout: typeof meta.figure_layout === 'string' ? meta.figure_layout : 'auto',
    columnA: strings(columns?.a),
    columnB: strings(columns?.b),
    correctMatches:
      answer?.matches && typeof answer.matches === 'object'
        ? (answer.matches as Record<string, string>)
        : null,
    visualType: r.visual_type ?? null,
    oldSyllabus: meta.syllabus === 'old',
    studentBatch: typeof meta.student_batch === 'string' ? meta.student_batch : null,
    meta,
  };
}
export type BankView = ReturnType<typeof bankView>;

/** A change in the old bank's terms. */
export interface BankPatch {
  questionText?: string;
  options?: readonly string[];
  correctIndex?: number | null;
  explanation?: string | null;
  difficulty?: string | null;
  topicTag?: string | null;
  questionType?: string | null;
  figureUrl?: string | null;
  stemImageUrls?: Record<string, string>;
  optionImageUrls?: Record<string, string>;
  columnA?: readonly string[] | null;
  columnB?: readonly string[] | null;
  correctMatches?: Record<string, string> | null;
}

const LETTERS = 'ABCDEFGHIJ';

/**
 * The store columns a patch changes, given the question's current options,
 * answer and images (options carry their own image keys; the matching pairs
 * ride in the answer).
 */
export function storeChanges(
  patch: BankPatch,
  current: Pick<StoreQuestionRow, 'options' | 'answer' | 'images'>,
) {
  const out: {
    stem?: string;
    options?: string;
    answer?: string | null;
    explanation?: string | null;
    difficulty?: StoreDifficulty | null;
    topic?: string | null;
    question_type?: StoreQuestionType;
    images?: string;
    match_columns?: string | null;
  } = {};
  if (patch.questionText !== undefined) out.stem = patch.questionText;
  if (patch.explanation !== undefined) out.explanation = patch.explanation;
  if (patch.difficulty !== undefined) out.difficulty = toStoreDifficulty(patch.difficulty);
  if (patch.topicTag !== undefined) out.topic = patch.topicTag;
  if (patch.questionType) out.question_type = storeTypeOf(patch.questionType);
  if (patch.options !== undefined || patch.optionImageUrls !== undefined) {
    const old = storedOptions(current.options);
    const texts = patch.options ?? old.map((o) => o.text);
    const images = patch.optionImageUrls;
    out.options = JSON.stringify(
      texts.map((text, i): StoredOption => {
        const url = images ? images[String(i)] : old[i]?.image_key;
        return {
          label: old[i]?.label ?? LETTERS[i] ?? String(i + 1),
          text,
          ...(url ? { image_key: toImageKey(url) } : {}),
        };
      }),
    );
  }
  if (patch.stemImageUrls !== undefined || patch.figureUrl !== undefined) {
    const map: Record<string, string> = { ...(patch.stemImageUrls ?? {}) };
    if (patch.figureUrl !== undefined) {
      if (patch.figureUrl) map['0'] = patch.figureUrl;
      else if (patch.stemImageUrls === undefined) delete map['0'];
    }
    const keys = Object.keys(map)
      .map(Number)
      .filter((n) => Number.isInteger(n))
      .sort((a, b) => a - b)
      .map((n) => map[String(n)])
      .filter((u): u is string => !!u?.trim())
      .map(toImageKey);
    if (patch.stemImageUrls === undefined && patch.figureUrl !== undefined) {
      // Only the first figure changed: keep the others.
      const rest = imageKeys(current.images).slice(1);
      out.images = JSON.stringify(patch.figureUrl ? [toImageKey(patch.figureUrl), ...rest] : rest);
    } else out.images = JSON.stringify(keys);
  }
  if (patch.columnA !== undefined || patch.columnB !== undefined) {
    out.match_columns =
      patch.columnA || patch.columnB
        ? JSON.stringify({ a: patch.columnA ?? [], b: patch.columnB ?? [] })
        : null;
  }
  if (patch.correctIndex !== undefined || patch.correctMatches !== undefined) {
    const old = (parse(current.answer) ?? {}) as { index?: number; matches?: unknown };
    const index = patch.correctIndex !== undefined ? patch.correctIndex : (old.index ?? null);
    const matches = patch.correctMatches !== undefined ? patch.correctMatches : old.matches;
    out.answer =
      index === null || index === undefined
        ? null
        : JSON.stringify({ index, ...(matches ? { matches } : {}) });
  }
  return out;
}

/**
 * Where a new bank question of a chapter belongs: the exam whose syllabus
 * holds the chapter's collection (exams.kb_id), else the collection's own
 * exam name, else NEET; the subject and class from the chapter.
 */
export async function chapterPlaces(db: TenantDb, chapterIds: readonly string[]) {
  const ids = [...new Set(chapterIds)];
  const [chapters, exams] = await Promise.all([
    ids.length === 0
      ? []
      : db.query
          .selectFrom('chapters as c')
          .leftJoin('knowledge_bases as k', 'k.id', 'c.kb_id')
          .select(['c.id', 'c.kb_id', 'c.subject_name', 'c.class_name', 'c.name', 'k.exam'])
          .where('c.id', 'in', ids)
          .execute(),
    db.query
      .selectFrom('exams')
      .select(['id', 'slug', 'name', 'kb_id'])
      .orderBy('sort_order')
      .execute(),
  ]);
  const fallback = exams.find((e) => e.slug === 'neet') ?? exams[0];
  const places = new Map<
    string,
    { examId: string; subject: string; classLevel: string | null; chapterName: string }
  >();
  for (const c of chapters) {
    const named = (c.exam ?? '').trim().toLowerCase();
    const exam =
      exams.find((e) => e.kb_id === c.kb_id) ??
      exams.find(
        (e) =>
          named && (e.slug === named.replace(/[^a-z0-9]+/g, '-') || e.name.toLowerCase() === named),
      ) ??
      fallback;
    if (!exam) continue;
    places.set(c.id, {
      examId: exam.id,
      subject: normalizeSubject(c.subject_name ?? 'other'),
      classLevel: c.class_name?.replace(/^class\s*/i, '').slice(0, 20) || null,
      chapterName: c.name,
    });
  }
  return places;
}

/** A new bank question in the old bank's terms. */
export interface NewBankQuestion extends BankPatch {
  questionText: string;
  options: readonly string[];
  source: 'kiwiteach' | 'ai' | 'reference' | 'import';
  meta?: Record<string, unknown>;
  timeToSolve?: number | null;
  visualType?: string | null;
}

/** Row values for `insertInto('questions')`; status verified (finished content). */
export function newQuestionValues(
  id: string,
  q: NewBankQuestion,
  place: { examId: string; subject: string; classLevel: string | null; chapterId: string | null },
  userId: string | null,
) {
  const changes = storeChanges(q, { options: '[]', answer: null, images: '[]' });
  const meta = Object.fromEntries(
    Object.entries(q.meta ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  );
  const now = Math.floor(Date.now() / 1000);
  return {
    id,
    exam_id: place.examId,
    subject: place.subject,
    chapter_id: place.chapterId,
    class_level: place.classLevel,
    topic: q.topicTag ?? null,
    question_type: storeTypeOf(q.questionType),
    stem: q.questionText,
    options: changes.options ?? '[]',
    answer: changes.answer ?? null,
    explanation: q.explanation ?? null,
    images: changes.images ?? '[]',
    difficulty: toStoreDifficulty(q.difficulty),
    match_columns: changes.match_columns ?? null,
    visual_type: q.visualType ?? null,
    time_to_solve: q.timeToSolve ?? null,
    source: q.source,
    status: LIVE_STATUS,
    meta: JSON.stringify(meta),
    created_by: userId,
    created_at: now,
    updated_at: now,
  };
}

/** Applies a change in the old bank's terms to one stored question (staff scope). */
export async function updateQuestion(db: TenantDb, id: string, patch: BankPatch) {
  const row = await db.query
    .selectFrom('questions')
    .select(['options', 'answer', 'images'])
    .where('id', '=', id)
    .executeTakeFirst();
  if (!row) return false;
  const set = storeChanges(patch, row);
  if (Object.keys(set).length === 0) return true;
  await db.query
    .updateTable('questions')
    .set({ ...set, updated_at: Math.floor(Date.now() / 1000) })
    .where('id', '=', id)
    .execute();
  return true;
}
