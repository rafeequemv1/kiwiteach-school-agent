import {
  CreateTestBody,
  RenameTestBody,
  routes,
  SchoolParams,
  TestParams,
  TestQuestionParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { bank, creatorNames, loadTest, pickQuestions } from '../lib/class-test';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Class tests: a school's teachers build a paper from chosen chapters, then
 * replace or remove questions. Every school member with 'tests.write' sees
 * the school's tests.
 */

const now = () => Math.floor(Date.now() / 1000);

export const classTestRoutes = new Hono<AppEnv>()
  .get(routes.classTests.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const tests = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const rows = await db.query
        .selectFrom('class_tests as t')
        .select((eb) => [
          't.id',
          't.name',
          't.created_by',
          't.created_at',
          't.updated_at',
          eb
            .selectFrom('class_test_questions as q')
            .select((sub) => sub.fn.countAll<number>().as('n'))
            .whereRef('q.test_id', '=', 't.id')
            .where('q.school_id', '=', schoolId)
            .as('questionCount'),
        ])
        .where('t.school_id', '=', schoolId)
        .orderBy('t.updated_at', 'desc')
        .limit(200)
        .execute();
      const names = await creatorNames(
        db,
        schoolId,
        rows.map((r) => r.created_by),
      );
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        questionCount: Number(r.questionCount ?? 0),
        createdBy: names.get(r.created_by) ?? null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    });
    return c.json(routes.classTests.response.parse({ tests }));
  })

  .post(
    routes.createTest.path,
    validate('param', SchoolParams),
    validate('json', CreateTestBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const chapterIds = body.chapters.map((ch) => ch.chapterId);
      if (new Set(chapterIds).size !== chapterIds.length) {
        throw new ApiError(400, 'invalid_input', 'Each chapter can be picked once.', {
          details: { chapters: ['Each chapter can be picked once.'] },
        });
      }
      const userId = c.var.user.id;
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const chapters = await bank(db, schoolId)
          .select(['c.id', 'c.name'])
          .where('c.id', 'in', chapterIds)
          .execute();
        const names = new Map(chapters.map((ch) => [ch.id, ch.name]));
        if (names.size !== chapterIds.length) {
          throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
        }
        const picked: string[] = [];
        const shortfalls: { chapterName: string; wanted: number; found: number }[] = [];
        for (const pick of body.chapters) {
          const ids = await pickQuestions(db, schoolId, pick);
          if (ids.length < pick.count) {
            shortfalls.push({
              chapterName: names.get(pick.chapterId) ?? '',
              wanted: pick.count,
              found: ids.length,
            });
          }
          picked.push(...ids);
        }
        if (picked.length === 0) {
          throw new ApiError(409, 'no_questions', 'No questions match those choices.');
        }
        const testId = crypto.randomUUID();
        await db.batch([
          db.query.insertInto('class_tests').values({
            id: testId,
            school_id: schoolId,
            created_by: userId,
            name: body.name,
          }),
          db.query.insertInto('class_test_questions').values(
            picked.map((questionId, position) => ({
              test_id: testId,
              school_id: schoolId,
              question_id: questionId,
              position,
            })),
          ),
        ]);
        return { test: await loadTest(db, schoolId, testId), shortfalls };
      });
      return c.json(routes.createTest.response.parse(result), 201);
    },
  )

  .get(routes.classTest.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    const test = await inSchool(c, schoolId, 'tests.write', (db) => loadTest(db, schoolId, testId));
    return c.json(routes.classTest.response.parse({ test, shortfalls: [] }));
  })

  .patch(
    routes.renameTest.path,
    validate('param', TestParams),
    validate('json', RenameTestBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
        await db.query
          .updateTable('class_tests')
          .set({ name, updated_at: now() })
          .where('school_id', '=', schoolId)
          .where('id', '=', testId)
          .execute();
        return loadTest(db, schoolId, testId);
      });
      return c.json(routes.renameTest.response.parse({ test, shortfalls: [] }));
    },
  )

  .delete(routes.deleteTest.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      const done = await db.query
        .deleteFrom('class_tests')
        .where('school_id', '=', schoolId)
        .where('id', '=', testId)
        .executeTakeFirst();
      if (Number(done.numDeletedRows) === 0) {
        throw new ApiError(404, 'test_not_found', 'Test not found.');
      }
    });
    return c.json({ ok: true as const });
  })

  .post(routes.replaceTestQuestion.path, validate('param', TestQuestionParams), async (c) => {
    const { schoolId, testId, questionId } = c.req.valid('param');
    const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const current = await loadTest(db, schoolId, testId);
      const old = current.questions.find((q) => q.id === questionId);
      const slot = await db.query
        .selectFrom('class_test_questions')
        .select('position')
        .where('school_id', '=', schoolId)
        .where('test_id', '=', testId)
        .where('question_id', '=', questionId)
        .executeTakeFirst();
      if (!old || !slot) throw new ApiError(404, 'question_not_found', 'Question not found.');
      const [next] = await pickQuestions(
        db,
        schoolId,
        { chapterId: old.chapterId, count: 1, difficulty: old.difficulty },
        current.questions.map((q) => q.id),
      );
      if (!next) {
        throw new ApiError(409, 'no_replacement', 'No other question in this chapter fits.');
      }
      await db.batch([
        db.query
          .deleteFrom('class_test_questions')
          .where('school_id', '=', schoolId)
          .where('test_id', '=', testId)
          .where('question_id', '=', questionId),
        db.query.insertInto('class_test_questions').values({
          test_id: testId,
          school_id: schoolId,
          question_id: next,
          position: slot.position,
        }),
        db.query
          .updateTable('class_tests')
          .set({ updated_at: now() })
          .where('school_id', '=', schoolId)
          .where('id', '=', testId),
      ]);
      return loadTest(db, schoolId, testId);
    });
    return c.json(routes.replaceTestQuestion.response.parse({ test, shortfalls: [] }));
  })

  .delete(routes.removeTestQuestion.path, validate('param', TestQuestionParams), async (c) => {
    const { schoolId, testId, questionId } = c.req.valid('param');
    const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
      await loadTest(db, schoolId, testId);
      await db.batch([
        db.query
          .deleteFrom('class_test_questions')
          .where('school_id', '=', schoolId)
          .where('test_id', '=', testId)
          .where('question_id', '=', questionId),
        db.query
          .updateTable('class_tests')
          .set({ updated_at: now() })
          .where('school_id', '=', schoolId)
          .where('id', '=', testId),
      ]);
      return loadTest(db, schoolId, testId);
    });
    return c.json(routes.removeTestQuestion.response.parse({ test, shortfalls: [] }));
  });
