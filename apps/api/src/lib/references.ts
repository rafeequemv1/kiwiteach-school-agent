import type { TenantDb } from '@kiwiteach/db';
import {
  DIFFICULTIES,
  IMPORT_TYPES,
  ImportType,
  type RefImportBody,
  type RefQuestion,
  stemHash,
} from '@kiwiteach/shared';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { chapterPlaces, newQuestionValues } from './bank-store';
import { inChunks } from './chunks';
import { existingHashes } from './content-import';

/** Reference questions (decision 0023): reading, importing and promoting. */

export const REF_COLUMNS = [
  'r.id',
  'r.kb_id',
  'r.chapter_id',
  'r.chapter_name',
  'r.subject_name',
  'r.question_text',
  'r.options',
  'r.correct_index',
  'r.explanation',
  'r.question_type',
  'r.difficulty',
  'r.topic_tag',
  'r.exam',
  'r.year',
  'r.paper_code',
  'r.source_number',
  'r.source_name',
  'r.image_url',
  'r.stem_hash',
  'r.promoted_question_id',
  'r.created_at',
] as const;

type Row = {
  id: string;
  kb_id: string | null;
  chapter_id: string | null;
  chapter_name: string | null;
  subject_name: string | null;
  question_text: string;
  options: string;
  correct_index: number | null;
  explanation: string | null;
  question_type: string;
  difficulty: string | null;
  topic_tag: string | null;
  exam: string | null;
  year: number | null;
  paper_code: string | null;
  source_number: string | null;
  source_name: string | null;
  image_url: string | null;
  promoted_question_id: string | null;
  created_at: number;
};

export function parseOptions(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

export function toRef(row: Row): RefQuestion {
  return {
    id: row.id,
    kbId: row.kb_id,
    chapterId: row.chapter_id,
    chapterName: row.chapter_name,
    subjectName: row.subject_name,
    questionText: row.question_text,
    options: parseOptions(row.options),
    correctIndex: row.correct_index,
    explanation: row.explanation,
    type: ImportType.safeParse(row.question_type).data ?? 'mcq',
    difficulty: DIFFICULTIES.find((d) => d === row.difficulty) ?? null,
    topic: row.topic_tag,
    exam: row.exam,
    year: row.year,
    paperCode: row.paper_code,
    sourceNumber: row.source_number,
    sourceName: row.source_name,
    imageUrl: row.image_url,
    promotedQuestionId: row.promoted_question_id,
    createdAt: row.created_at,
  };
}

export async function readRef(db: TenantDb, id: string) {
  const row = await db.query
    .selectFrom('reference_questions as r')
    .select(REF_COLUMNS)
    .where('r.id', '=', id)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'reference_not_found', 'Reference question not found.');
  return row;
}

/** A chapter's collection, name and subject; 404 when there is no such chapter. */
export async function chapterInfo(db: TenantDb, chapterId: string) {
  const ch = await db.query
    .selectFrom('chapters as c')
    .select(['c.id', 'c.kb_id', 'c.name', 'c.subject_name', 'c.class_name'])
    .where('c.id', '=', chapterId)
    .executeTakeFirst();
  if (!ch) throw new ApiError(404, 'reference_chapter_not_found', 'Chapter not found.');
  return ch;
}

/** 21 values are bound per row and D1 allows 100. */
const ROWS_PER_INSERT = 4;
const blank = (s: string) => s || null;

export async function importRefs(
  db: TenantDb,
  body: z.output<typeof RefImportBody>,
  userId: string,
) {
  const { paper } = body;
  const ch = paper.chapterId ? await chapterInfo(db, paper.chapterId) : null;
  const hashed = body.rows.map((row) => ({ row, hash: stemHash(row.questionText) }));
  const known = await inChunks([...new Set(hashed.map((h) => h.hash))], (part) =>
    db.query
      .selectFrom('reference_questions as r')
      .select('r.stem_hash')
      .where('r.stem_hash', 'in', part)
      .execute(),
  );
  const seen = new Set(known.map((k) => k.stem_hash));
  const fresh = hashed.filter(({ hash }) => {
    if (seen.has(hash)) return false;
    seen.add(hash);
    return true;
  });
  const values = fresh.map(({ row, hash }) => ({
    id: crypto.randomUUID(),
    kb_id: ch?.kb_id ?? null,
    chapter_id: ch?.id ?? null,
    question_text: row.questionText,
    options: JSON.stringify(row.options),
    correct_index: row.correctIndex,
    explanation: blank(row.explanation),
    question_type: row.type,
    difficulty: row.difficulty,
    subject_name: blank(paper.subjectName) ?? ch?.subject_name ?? null,
    chapter_name: ch?.name ?? null,
    topic_tag: blank(row.topic),
    exam: blank(paper.exam),
    year: paper.year,
    paper_code: blank(paper.paperCode),
    source_number: blank(row.sourceNumber),
    source_name: blank(body.sourceName),
    import_format: body.format,
    image_url: row.imageUrl,
    stem_hash: hash,
    created_by: userId,
  }));
  const inserts = [];
  for (let i = 0; i < values.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('reference_questions').values(values.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  if (inserts.length > 0) await db.batch(inserts);
  return {
    inserted: values.length,
    skippedDuplicates: body.rows.length - values.length,
    ids: values.map((v) => v.id),
  };
}

/**
 * Copies a reference question into the question store (source 'reference')
 * as a question of a chapter (it joins the review queue), and links the two.
 */
export async function promoteRef(db: TenantDb, refId: string, chapterId: string, userId: string) {
  const ref = await readRef(db, refId);
  if (ref.promoted_question_id) {
    throw new ApiError(409, 'reference_promoted', 'This question is already in the bank.');
  }
  const options = parseOptions(ref.options);
  if (options.length < 2 || ref.correct_index === null || ref.correct_index >= options.length) {
    throw new ApiError(
      400,
      'reference_incomplete',
      'Give the question at least two options and an answer first.',
    );
  }
  const ch = await chapterInfo(db, chapterId);
  const hash = stemHash(ref.question_text);
  if ((await existingHashes(db, ch.kb_id, [hash])).size > 0) {
    throw new ApiError(409, 'reference_duplicate', 'The collection already has this question.');
  }
  const questionId = crypto.randomUUID();
  const tag = [ref.exam, ref.year].filter(Boolean).join(' ');
  const place = (await chapterPlaces(db, [ch.id])).get(ch.id);
  if (!place) throw new ApiError(404, 'exam_not_found', 'No exam to file this question under.');
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.query.insertInto('questions').values(
      newQuestionValues(
        questionId,
        {
          questionText: ref.question_text,
          options,
          correctIndex: ref.correct_index,
          difficulty: ref.difficulty,
          questionType: IMPORT_TYPES[ImportType.safeParse(ref.question_type).data ?? 'mcq'],
          explanation: ref.explanation,
          figureUrl: ref.image_url,
          topicTag: ref.topic_tag,
          visualType: ref.image_url ? 'figure' : 'none',
          source: 'reference',
          meta: { stem_hash: hash, reference_id: ref.id, student_batch: 'regular' },
        },
        { ...place, chapterId: ch.id },
        userId,
      ),
    ),
    ...(tag
      ? [
          db.query
            .insertInto('question_tags')
            .values({ question_id: questionId, tag: tag.slice(0, 100) }),
        ]
      : []),
    db.query
      .updateTable('reference_questions')
      .set({
        promoted_question_id: questionId,
        promoted_at: now,
        updated_at: now,
        kb_id: ch.kb_id,
        chapter_id: ch.id,
        chapter_name: ch.name,
      })
      .where('id', '=', refId),
  ]);
  return questionId;
}
