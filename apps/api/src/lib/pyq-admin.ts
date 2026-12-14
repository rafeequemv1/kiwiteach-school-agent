import type { TenantDb } from '@kiwiteach/db';
import { mathErrors, normalizeQuestionText } from '@kiwiteach/questions/validate';
import { normalizeSubject, type PyqBody } from '@kiwiteach/shared';
import { sql } from 'kysely';
import type * as z from 'zod';
import { ApiError } from '../errors';
import {
  answerIndex,
  contentHash,
  findExam,
  findOrCreatePaper,
  imageKeys,
  imageUrl,
  nextNumber,
  optionTexts,
  searchQuery,
  storeFor,
  syllabusChapters,
  toImageKey,
  toStoredOptions,
  unixNow,
} from './question-store';

/**
 * The past-year question manager's reads and writes (routes/content-pyq.ts,
 * decision 0016) on the question store (decision 0028): a PYQ is a question
 * in a paper. Every function is scoped to one exam and takes its database
 * from storeFor().
 */

const COLUMNS = [
  'q.id',
  'q.subject',
  'q.topic',
  'q.class_level',
  'q.stem',
  'q.options',
  'q.answer',
  'q.explanation',
  'q.difficulty',
  'q.images',
  'q.status',
  'pq.paper_id',
  'pq.question_number',
  'pq.section',
  'p.year',
  'p.paper_code',
  'e.slug',
  'e.name as exam_name',
  'c.name as chapter_name',
] as const;

function base(db: TenantDb) {
  return db.query
    .selectFrom('paper_questions as pq')
    .innerJoin('questions as q', 'q.id', 'pq.question_id')
    .innerJoin('exam_papers as p', 'p.id', 'pq.paper_id')
    .innerJoin('exams as e', 'e.id', 'p.exam_id')
    .leftJoin('chapters as c', 'c.id', 'q.chapter_id');
}

export function readOne(db: TenantDb, id: string) {
  return base(db).select(COLUMNS).where('q.id', '=', id).executeTakeFirst();
}

type Row = NonNullable<Awaited<ReturnType<typeof readOne>>>;

export function toPyq(row: Row, origin: string) {
  const image = imageKeys(row.images)[0];
  return {
    id: row.id,
    year: row.year,
    subjectName: row.section ?? row.subject,
    chapterName: row.chapter_name,
    topicTag: row.topic,
    className: row.class_level,
    questionText: row.stem,
    options: optionTexts(row.options),
    correctIndex: answerIndex(row.answer),
    explanation: row.explanation,
    difficulty: row.difficulty,
    sourceExam: row.exam_name,
    paperCode: row.paper_code || null,
    imageUrl: image ? imageUrl(image, origin) : null,
    examSlug: row.slug,
    questionNumber: row.question_number,
    status: row.status,
  };
}

export type Body = z.output<typeof PyqBody>;

/** The question's columns from the manager's form; refuses maths KaTeX cannot render. */
async function columnsOf(db: TenantDb, body: Body, examId: string, kbId: string | null) {
  const stem = normalizeQuestionText(body.questionText);
  const options = toStoredOptions(body.options);
  const explanation = body.explanation ? normalizeQuestionText(body.explanation) : null;
  const errors = [stem, ...options.map((o) => o.text), explanation ?? ''].flatMap(mathErrors);
  if (errors.length > 0) {
    throw new ApiError(400, 'math_render_error', `Maths that cannot be shown: ${errors[0]}`);
  }
  let chapterId: string | null = null;
  if (body.chapterName) {
    chapterId = (await syllabusChapters(db, kbId)).get(body.chapterName.toLowerCase()) ?? null;
    if (!chapterId) {
      throw new ApiError(400, 'chapter_not_found', 'That chapter is not in the exam syllabus.');
    }
  }
  const difficulty = body.difficulty?.toLowerCase() as 'easy' | 'medium' | 'hard' | undefined;
  return {
    exam_id: examId,
    subject: normalizeSubject(body.subjectName),
    chapter_id: chapterId,
    topic: body.topicTag || null,
    class_level: body.className.replace(/^class\s*/i, '') || null,
    stem,
    options: JSON.stringify(options),
    answer: JSON.stringify({ index: body.correctIndex }),
    explanation,
    images: JSON.stringify(body.imageUrl ? [toImageKey(body.imageUrl)] : []),
    difficulty: difficulty ?? null,
    content_hash: await contentHash(
      stem,
      options.map((o) => o.text),
    ),
    updated_at: unixNow(),
  };
}

/** The paper the form names (exam, year, paper code), created as published if new. */
async function paperOf(db: TenantDb, body: Body) {
  const exam = await findExam(db, body.sourceExam || 'neet');
  const paperId = await findOrCreatePaper(
    db,
    { examId: exam.id, year: body.year, session: 'main', paperCode: body.paperCode },
    'published',
  );
  return { exam, paperId };
}

function linkExam(db: TenantDb, questionId: string, examId: string) {
  return db.query
    .insertInto('question_exams')
    .values({ question_id: questionId, exam_id: examId })
    .onConflict((oc) => oc.doNothing());
}

/** Writes that put a question at its place in the paper the form names. */
async function placeWrites(db: TenantDb, id: string, paperId: string, body: Body) {
  const placed = await db.query
    .selectFrom('paper_questions')
    .select(['paper_id', 'question_number'])
    .where('question_id', '=', id)
    .orderBy('paper_id')
    .executeTakeFirst();
  if (!placed) throw new ApiError(404, 'pyq_not_found', 'Question not found.');
  if (placed.paper_id === paperId) {
    return [
      db.query
        .updateTable('paper_questions')
        .set({ section: body.subjectName })
        .where('paper_id', '=', paperId)
        .where('question_number', '=', placed.question_number),
    ];
  }
  // Moved to another year, exam or paper code: it keeps its number when free.
  const taken = await db.query
    .selectFrom('paper_questions')
    .select('question_id')
    .where('paper_id', '=', paperId)
    .where('question_number', '=', placed.question_number)
    .executeTakeFirst();
  return [
    db.query
      .deleteFrom('paper_questions')
      .where('paper_id', '=', placed.paper_id)
      .where('question_number', '=', placed.question_number),
    db.query.insertInto('paper_questions').values({
      paper_id: paperId,
      question_number: taken ? await nextNumber(db, paperId) : placed.question_number,
      section: body.subjectName,
      question_id: id,
    }),
  ];
}

export type PyqCursor = [number, string, number];

/** Years and subjects (as printed) of one exam's papers. */
export async function pyqFacets(main: TenantDb, exam: string) {
  const db = storeFor(main, exam);
  const scoped = () => base(db).where('e.slug', '=', exam);
  const [years, subjects] = await Promise.all([
    scoped()
      .select((eb) => ['p.year', eb.fn.countAll<number>().as('count')])
      .groupBy('p.year')
      .orderBy('p.year', 'desc')
      .execute(),
    scoped()
      .select((eb) => [
        eb.fn.coalesce('pq.section', 'q.subject').as('label'),
        eb.fn.countAll<number>().as('count'),
      ])
      .groupBy('label')
      .orderBy('label')
      .execute(),
  ]);
  return {
    years: years.map((y) => ({ year: y.year, count: y.count })),
    subjects: subjects.map((s) => ({ name: s.label, count: s.count })),
  };
}

/** A page of one exam's PYQs, newest year first, in paper order (keyset paging). */
export async function pyqPage(
  main: TenantDb,
  f: {
    exam: string;
    year?: number;
    subject?: string;
    search?: string;
    limit: number;
    after: PyqCursor | null;
  },
) {
  const db = storeFor(main, f.exam);
  const match = f.search ? searchQuery(f.search) : null;
  if (f.search && !match) return { rows: [], total: 0 };
  let list = base(db).where('e.slug', '=', f.exam);
  if (f.year !== undefined) list = list.where('p.year', '=', f.year);
  const subject = f.subject;
  if (subject) {
    list = list.where((eb) =>
      eb.or([eb('pq.section', '=', subject), eb('q.subject', '=', subject)]),
    );
  }
  if (match) {
    list = list
      .innerJoin('questions_fts as f', 'f.question_id', 'q.id')
      .where(sql<boolean>`f.body match ${match}`);
  }
  let page = list
    .select(COLUMNS)
    .orderBy('p.year', 'desc')
    .orderBy('pq.paper_id')
    .orderBy('pq.question_number')
    .limit(f.limit + 1);
  if (f.after) {
    const [y, paper, n] = f.after;
    page = page.where((eb) =>
      eb.or([
        eb('p.year', '<', y),
        eb.and([eb('p.year', '=', y), eb('pq.paper_id', '>', paper)]),
        eb.and([
          eb('p.year', '=', y),
          eb('pq.paper_id', '=', paper),
          eb('pq.question_number', '>', n),
        ]),
      ]),
    );
  }
  const [rows, count] = await Promise.all([
    page.execute(),
    list.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
  ]);
  return { rows, total: count.n };
}

/** Adds a question at the end of the paper the form names; returns it. */
export async function createPyq(main: TenantDb, body: Body, userId: string) {
  const key = body.sourceExam || 'neet';
  const db = storeFor(main, key);
  const { exam, paperId } = await paperOf(db, body);
  const columns = await columnsOf(db, body, exam.id, exam.kb_id);
  const id = crypto.randomUUID();
  await db.batch([
    db.query
      .insertInto('questions')
      .values({ ...columns, id, source: 'pyq', status: 'verified', created_by: userId }),
    db.query.insertInto('paper_questions').values({
      paper_id: paperId,
      question_number: await nextNumber(db, paperId),
      section: body.subjectName,
      question_id: id,
    }),
    linkExam(db, id, exam.id),
  ]);
  return { db, id };
}

/** Corrects a question, moving it when the form names another paper. */
export async function editPyq(main: TenantDb, id: string, body: Body) {
  const db = storeFor(main, body.sourceExam || 'neet');
  const known = await db.query
    .selectFrom('questions')
    .select('id')
    .where('id', '=', id)
    .executeTakeFirst();
  if (!known) throw new ApiError(404, 'pyq_not_found', 'Question not found.');
  const { exam, paperId } = await paperOf(db, body);
  const columns = await columnsOf(db, body, exam.id, exam.kb_id);
  await db.batch([
    db.query.updateTable('questions').set(columns).where('id', '=', id),
    linkExam(db, id, exam.id),
    ...(await placeWrites(db, id, paperId, body)),
  ]);
  return db;
}
