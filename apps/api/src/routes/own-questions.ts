import type { TenantDb } from '@kiwiteach/db';
import {
  AddOwnToTestBody,
  DeleteOwnQuestionQuery,
  OwnQuestionBody,
  OwnQuestionParams,
  OwnQuestionsQuery,
  routes,
  SchoolParams,
  TestParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import type * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { touch } from '../lib/class-test-checks';
import { insertOwnTestQuestions } from '../lib/own-questions';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { requireMcqTest } from '../lib/written-test';

/**
 * The school's own questions, for its teachers (Question bank > Browse >
 * Our questions): list and search them, write, edit and delete them, and add
 * them to a class test. Every query pins the school; reading needs
 * questions.read and changing needs tests.write.
 */

const COLUMNS = [
  'q.id',
  'q.question_text',
  'q.options',
  'q.correct_index',
  'q.explanation',
  'q.difficulty',
  'q.topic_tag',
  'q.subject_name',
  'q.chapter_name',
  'q.source',
  'q.created_by',
  'q.created_at',
] as const;

interface Row {
  id: string;
  question_text: string;
  options: string;
  correct_index: number | null;
  explanation: string | null;
  difficulty: string | null;
  topic_tag: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  source: 'manual' | 'ai_file' | 'ai_chapter';
  created_by: string | null;
  created_at: number;
}

function toOwnQuestion(r: Row, usedIn: number) {
  let options: string[] = [];
  try {
    const parsed: unknown = JSON.parse(r.options);
    if (Array.isArray(parsed)) options = parsed.map((o) => String(o ?? ''));
  } catch {
    options = [];
  }
  return {
    id: r.id,
    questionText: r.question_text,
    options,
    correctIndex: r.correct_index,
    explanation: r.explanation,
    difficulty: r.difficulty,
    topicTag: r.topic_tag,
    subjectName: r.subject_name,
    chapterName: r.chapter_name,
    source: r.source,
    createdBy: r.created_by,
    createdAt: r.created_at,
    usedIn,
  };
}

/** The values to store for a question body. */
function columnsOf(body: z.output<typeof OwnQuestionBody>) {
  return {
    question_text: body.questionText,
    options: JSON.stringify(body.options),
    correct_index: body.correctIndex,
    explanation: body.explanation || null,
    difficulty: body.difficulty,
    topic_tag: body.topicTag || null,
    subject_name: body.subjectName || null,
    chapter_name: body.chapterName || null,
  };
}

/** One question with the tests that use it, or 404. */
async function loadOne(db: TenantDb, schoolId: string, questionId: string) {
  const row = await db.query
    .selectFrom('school_questions as q')
    .select(COLUMNS)
    .where('q.school_id', '=', schoolId)
    .where('q.id', '=', questionId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
  const tests = await db.query
    .selectFrom('class_test_own_questions as o')
    .innerJoin('class_tests as t', 't.id', 'o.test_id')
    .select(['t.id', 't.name'])
    .where('o.school_id', '=', schoolId)
    .where('t.school_id', '=', schoolId)
    .where('o.question_id', '=', questionId)
    .orderBy('t.updated_at', 'desc')
    .execute();
  return { question: toOwnQuestion(row, tests.length), tests };
}

export const ownQuestionRoutes = new Hono<AppEnv>()
  .get(
    routes.ownQuestions.path,
    validate('param', SchoolParams),
    validate('query', OwnQuestionsQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { q, subject, chapter, difficulty, limit, offset } = c.req.valid('query');
      const result = await inSchool(c, schoolId, 'questions.read', async (db) => {
        let filtered = db.query
          .selectFrom('school_questions as q')
          .where('q.school_id', '=', schoolId);
        // A % or _ in the words matches any text, which is harmless here.
        if (q) filtered = filtered.where('q.question_text', 'like', `%${q}%`);
        if (subject) filtered = filtered.where('q.subject_name', '=', subject);
        if (chapter) filtered = filtered.where('q.chapter_name', '=', chapter);
        if (difficulty) filtered = filtered.where('q.difficulty', '=', difficulty);
        const [rows, count, names] = await Promise.all([
          filtered
            .select(COLUMNS)
            .orderBy('q.created_at', 'desc')
            .orderBy('q.id')
            .limit(limit)
            .offset(offset)
            .execute(),
          filtered.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
          db.query
            .selectFrom('school_questions as q')
            .select(['q.subject_name', 'q.chapter_name'])
            .distinct()
            .where('q.school_id', '=', schoolId)
            .limit(500)
            .execute(),
        ]);
        const ids = rows.map((r) => r.id);
        const uses =
          ids.length === 0
            ? []
            : await db.query
                .selectFrom('class_test_own_questions')
                .select((eb) => ['question_id', eb.fn.countAll<number>().as('n')])
                .where('school_id', '=', schoolId)
                .where('question_id', 'in', ids)
                .groupBy('question_id')
                .execute();
        const used = new Map(uses.map((u) => [u.question_id, Number(u.n)]));
        const subjects = [
          ...new Set(names.flatMap((n) => (n.subject_name ? [n.subject_name] : []))),
        ].sort();
        const chapters = names
          .flatMap((n) =>
            n.chapter_name ? [{ name: n.chapter_name, subjectName: n.subject_name }] : [],
          )
          .sort((a, b) => a.name.localeCompare(b.name));
        return {
          questions: rows.map((r) => toOwnQuestion(r, used.get(r.id) ?? 0)),
          total: Number(count.n),
          subjects,
          chapters,
        };
      });
      return c.json(routes.ownQuestions.response.parse(result));
    },
  )

  .get(routes.ownQuestion.path, validate('param', OwnQuestionParams), async (c) => {
    const { schoolId, questionId } = c.req.valid('param');
    const result = await inSchool(c, schoolId, 'questions.read', (db) =>
      loadOne(db, schoolId, questionId),
    );
    return c.json(routes.ownQuestion.response.parse(result));
  })

  .post(
    routes.createOwnQuestion.path,
    validate('param', SchoolParams),
    validate('json', OwnQuestionBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const id = crypto.randomUUID();
        await db.query
          .insertInto('school_questions')
          .values({
            id,
            school_id: schoolId,
            created_by: userId,
            source: 'manual',
            ...columnsOf(body),
          })
          .execute();
        return loadOne(db, schoolId, id);
      });
      return c.json(routes.createOwnQuestion.response.parse(result), 201);
    },
  )

  .patch(
    routes.updateOwnQuestion.path,
    validate('param', OwnQuestionParams),
    validate('json', OwnQuestionBody),
    async (c) => {
      const { schoolId, questionId } = c.req.valid('param');
      const body = c.req.valid('json');
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const done = await db.query
          .updateTable('school_questions')
          .set(columnsOf(body))
          .where('school_id', '=', schoolId)
          .where('id', '=', questionId)
          .executeTakeFirst();
        if (Number(done.numUpdatedRows) === 0) {
          throw new ApiError(404, 'question_not_found', 'Question not found.');
        }
        return loadOne(db, schoolId, questionId);
      });
      return c.json(routes.updateOwnQuestion.response.parse(result));
    },
  )

  .delete(
    routes.deleteOwnQuestion.path,
    validate('param', OwnQuestionParams),
    validate('query', DeleteOwnQuestionQuery),
    async (c) => {
      const { schoolId, questionId } = c.req.valid('param');
      const { force } = c.req.valid('query');
      await inSchool(c, schoolId, 'tests.write', async (db) => {
        const { tests } = await loadOne(db, schoolId, questionId);
        if (tests.length > 0 && !force) {
          throw new ApiError(
            409,
            'own_question_in_use',
            'Class tests use this question. Remove it from them first, or delete it anyway.',
            { details: { tests: tests.map((t) => t.name) } },
          );
        }
        await db.batch([
          ...tests.map((t) => touch(db, schoolId, t.id)),
          db.query
            .deleteFrom('class_test_own_questions')
            .where('school_id', '=', schoolId)
            .where('question_id', '=', questionId),
          db.query
            .deleteFrom('school_questions')
            .where('school_id', '=', schoolId)
            .where('id', '=', questionId),
        ]);
      });
      return c.json(routes.deleteOwnQuestion.response.parse({ ok: true }));
    },
  )

  .post(
    routes.addOwnQuestionsToTest.path,
    validate('param', TestParams),
    validate('json', AddOwnToTestBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const ids = [...new Set(c.req.valid('json').questionIds)];
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const test = await db.query
          .selectFrom('class_tests')
          .select(['id', 'paper_kind as paperKind'])
          .where('school_id', '=', schoolId)
          .where('id', '=', testId)
          .executeTakeFirst();
        if (!test) throw new ApiError(404, 'test_not_found', 'Test not found.');
        requireMcqTest(test, 'adding multiple-choice questions');
        const found = await db.query
          .selectFrom('school_questions')
          .select('id')
          .where('school_id', '=', schoolId)
          .where('id', 'in', ids)
          .execute();
        if (found.length !== ids.length) {
          throw new ApiError(404, 'question_not_found', 'One of those questions is not available.');
        }
        const [already, bankLast, ownLast] = await Promise.all([
          db.query
            .selectFrom('class_test_own_questions')
            .select('question_id')
            .where('school_id', '=', schoolId)
            .where('test_id', '=', testId)
            .execute(),
          lastPosition(db, 'class_test_questions', schoolId, testId),
          lastPosition(db, 'class_test_own_questions', schoolId, testId),
        ]);
        const have = new Set(already.map((a) => a.question_id));
        const fresh = ids.filter((id) => !have.has(id));
        const start = Math.max(bankLast, ownLast) + 1;
        if (fresh.length > 0) {
          await db.batch([
            ...insertOwnTestQuestions(
              db,
              schoolId,
              testId,
              fresh.map((questionId, i) => ({ questionId, position: start + i })),
            ),
            touch(db, schoolId, testId),
          ]);
        }
        const [bankCount, ownCount] = await Promise.all([
          countIn(db, 'class_test_questions', schoolId, testId),
          countIn(db, 'class_test_own_questions', schoolId, testId),
        ]);
        return { added: fresh.length, questionCount: bankCount + ownCount };
      });
      return c.json(routes.addOwnQuestionsToTest.response.parse(result));
    },
  );

type TestTable = 'class_test_questions' | 'class_test_own_questions';

async function lastPosition(db: TenantDb, table: TestTable, schoolId: string, testId: string) {
  const row = await db.query
    .selectFrom(table)
    .select(sql<number | null>`max(position)`.as('p'))
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .executeTakeFirst();
  return row?.p ?? -1;
}

async function countIn(db: TenantDb, table: TestTable, schoolId: string, testId: string) {
  const row = await db.query
    .selectFrom(table)
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}
