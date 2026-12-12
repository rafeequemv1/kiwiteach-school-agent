import type { TenantDb } from '@kiwiteach/db';
import { PyqBody, PyqParams, PyqQuery, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { reembed } from '../lib/embed-refresh';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The past-year question manager for KiwiTeach operators (decision 0016):
 * browse by year and subject, correct a question, add one. The public PYQ
 * pages read the same table.
 */

const OPERATOR = ['operator'] as const;
const Cursor = z.tuple([z.number().int(), z.string().max(64)]);
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const COLUMNS = [
  'id',
  'year',
  'subject_name',
  'chapter_name',
  'topic_tag',
  'class_name',
  'question_text',
  'options',
  'choice_a',
  'choice_b',
  'choice_c',
  'choice_d',
  'correct_index',
  'explanation',
  'difficulty',
  'source_exam',
  'paper_code',
  'image_url',
] as const;

interface PyqRow {
  id: string;
  year: number | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  class_name: string | null;
  question_text: string;
  options: string | null;
  choice_a: string | null;
  choice_b: string | null;
  choice_c: string | null;
  choice_d: string | null;
  correct_index: number | null;
  explanation: string | null;
  difficulty: string | null;
  source_exam: string | null;
  paper_code: string | null;
  image_url: string | null;
}

/** Old rows keep options as strings or as {key, text|html} objects; some only in choice_a..d. */
function optionTexts(row: PyqRow): string[] {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(row.options ?? 'null');
  } catch {
    parsed = null;
  }
  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((o) => {
      if (typeof o === 'string') return o;
      const obj = (o ?? {}) as { text?: unknown; html?: unknown };
      return String(obj.text ?? obj.html ?? '');
    });
  }
  return [row.choice_a, row.choice_b, row.choice_c, row.choice_d].filter(
    (c): c is string => typeof c === 'string' && c !== '',
  );
}

function toPyq(row: PyqRow) {
  return {
    id: row.id,
    year: row.year,
    subjectName: row.subject_name,
    chapterName: row.chapter_name,
    topicTag: row.topic_tag,
    className: row.class_name,
    questionText: row.question_text,
    options: optionTexts(row),
    correctIndex: row.correct_index,
    explanation: row.explanation,
    difficulty: row.difficulty,
    sourceExam: row.source_exam,
    paperCode: row.paper_code,
    imageUrl: row.image_url,
  };
}

/** Columns for a new or corrected question, in both of the old app's layouts. */
function columnsOf(body: z.output<typeof PyqBody>) {
  const choice = (i: number) => body.options[i] ?? null;
  return {
    year: body.year,
    subject_name: body.subjectName,
    chapter_name: body.chapterName || null,
    topic_tag: body.topicTag || null,
    class_name: body.className || null,
    question_text: body.questionText,
    options: JSON.stringify(body.options),
    choice_a: choice(0),
    choice_b: choice(1),
    choice_c: choice(2),
    choice_d: choice(3),
    correct_index: body.correctIndex,
    correct_answer: LETTERS[body.correctIndex] ?? null,
    explanation: body.explanation || null,
    difficulty: body.difficulty,
    source_exam: body.sourceExam || null,
    paper_code: body.paperCode || null,
    image_url: body.imageUrl,
    question_format: body.imageUrl ? 'figure' : 'text',
    updated_at: new Date().toISOString(),
  };
}

function readOne(db: TenantDb, id: string) {
  return db.query
    .selectFrom('pyq_questions_neet')
    .select(COLUMNS)
    .where('id', '=', id)
    .executeTakeFirst();
}

export const contentPyqRoutes = new Hono<AppEnv>()
  .get(routes.pyqFacets.path, async (c) => {
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const [years, subjects] = await Promise.all([
        db.query
          .selectFrom('pyq_questions_neet')
          .select((eb) => ['year', eb.fn.countAll<number>().as('count')])
          .where('year', 'is not', null)
          .groupBy('year')
          .orderBy('year', 'desc')
          .execute(),
        db.query
          .selectFrom('pyq_questions_neet')
          .select((eb) => ['subject_name', eb.fn.countAll<number>().as('count')])
          .where('subject_name', 'is not', null)
          .groupBy('subject_name')
          .orderBy('subject_name')
          .execute(),
      ]);
      return {
        years: years.map((y) => ({ year: y.year ?? 0, count: y.count })),
        subjects: subjects.map((s) => ({ name: s.subject_name ?? '', count: s.count })),
      };
    });
    return c.json(routes.pyqFacets.response.parse(result));
  })

  .get(routes.pyqList.path, validate('query', PyqQuery), async (c) => {
    const { year, subject, search, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, Cursor);
    const { rows, total } = await asPlatform(c, OPERATOR, async (db) => {
      let base = db.query.selectFrom('pyq_questions_neet');
      if (year !== undefined) base = base.where('year', '=', year);
      if (subject) base = base.where('subject_name', '=', subject);
      if (search) base = base.where('question_text', 'like', `%${search.replace(/[%_]/g, '')}%`);
      let page = base
        .select(COLUMNS)
        .orderBy(sql`coalesce(year, 0)`, 'desc')
        .orderBy('id')
        .limit(limit + 1);
      if (after) {
        page = page.where(
          sql<boolean>`(coalesce(year, 0) < ${after[0]} or (coalesce(year, 0) = ${after[0]} and id > ${after[1]}))`,
        );
      }
      const [rows, count] = await Promise.all([
        page.execute(),
        base.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return { rows, total: count.n };
    });
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const nextCursor = rows.length > limit && last ? encodeCursor([last.year ?? 0, last.id]) : null;
    return c.json(
      routes.pyqList.response.parse({ questions: shown.map(toPyq), total, nextCursor }),
    );
  })

  .post(routes.createPyq.path, validate('json', PyqBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const question = await asPlatform(c, OPERATOR, async (db) => {
      const id = crypto.randomUUID();
      const columns = columnsOf(body);
      await db.query
        .insertInto('pyq_questions_neet')
        .values({
          ...columns,
          id,
          created_at: columns.updated_at,
          question_type: 'mcq',
          metadata: '{}',
          tags: '[]',
          uploaded_by: userId,
          sample_key: Math.random(),
        })
        .execute();
      await reembed(c, db, 'pyq', [id]);
      return readOne(db, id);
    });
    if (!question) throw new ApiError(500, 'internal', 'The question was not saved.');
    return c.json(routes.createPyq.response.parse({ question: toPyq(question) }));
  })

  .patch(
    routes.editPyq.path,
    validate('param', PyqParams),
    validate('json', PyqBody),
    async (c) => {
      const { pyqId } = c.req.valid('param');
      const body = c.req.valid('json');
      const question = await asPlatform(c, OPERATOR, async (db) => {
        const done = await db.query
          .updateTable('pyq_questions_neet')
          .set(columnsOf(body))
          .where('id', '=', pyqId)
          .executeTakeFirst();
        if (Number(done.numUpdatedRows) === 0) {
          throw new ApiError(404, 'pyq_not_found', 'Question not found.');
        }
        await reembed(c, db, 'pyq', [pyqId]);
        return readOne(db, pyqId);
      });
      if (!question) throw new ApiError(404, 'pyq_not_found', 'Question not found.');
      return c.json(routes.editPyq.response.parse({ question: toPyq(question) }));
    },
  );
