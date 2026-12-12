import {
  ReplaceQuery,
  routes,
  SetTestQuestionsBody,
  TestParams,
  TestQuestionParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { insertTestQuestions, loadTest } from '../lib/class-test';
import { checkQuestions, touch } from '../lib/class-test-checks';
import { candidates } from '../lib/class-test-pick';
import { recordUsage } from '../lib/question-usage';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Editing a class test's paper: replace one question (same chapter, with the
 * old replace menu's difficulty, style and topic choices), remove one, or set
 * the whole ordered list (reorder, add hand-picked questions, undo and redo).
 */

export const classTestQuestionRoutes = new Hono<AppEnv>()
  .post(
    routes.replaceTestQuestion.path,
    validate('param', TestQuestionParams),
    validate('query', ReplaceQuery),
    async (c) => {
      const { schoolId, testId, questionId } = c.req.valid('param');
      const options = c.req.valid('query');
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
        const difficulty =
          options.difficulty === 'any' ? null : (options.difficulty ?? old.difficulty);
        const kind =
          options.kind === 'any'
            ? undefined
            : (options.kind ?? (old.kind === 'other' ? undefined : old.kind));
        const [next] = await candidates(db, schoolId, {
          chapterId: old.chapterId,
          difficulty,
          kind,
          topics: options.sameTopic && old.topicTag ? [old.topicTag] : undefined,
          excludeTest: testId,
          limit: 1,
        });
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
            question_id: next.id,
            position: slot.position,
          }),
          ...recordUsage(db, schoolId, 'class_test', testId, [next.id]),
          touch(db, schoolId, testId),
        ]);
        return loadTest(db, schoolId, testId);
      });
      return c.json(routes.replaceTestQuestion.response.parse({ test, shortfalls: [] }));
    },
  )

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
        touch(db, schoolId, testId),
      ]);
      return loadTest(db, schoolId, testId);
    });
    return c.json(routes.removeTestQuestion.response.parse({ test, shortfalls: [] }));
  })

  .post(
    routes.setTestQuestions.path,
    validate('param', TestParams),
    validate('json', SetTestQuestionsBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { questionIds } = c.req.valid('json');
      const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const current = await loadTest(db, schoolId, testId);
        // Questions already in the test stay even if the bank no longer offers
        // them to this school; new ones must come from the school's bank.
        const kept = new Set(current.questions.map((q) => q.id));
        await checkQuestions(
          db,
          schoolId,
          questionIds.filter((id) => !kept.has(id)),
        );
        await db.batch([
          db.query
            .deleteFrom('class_test_questions')
            .where('school_id', '=', schoolId)
            .where('test_id', '=', testId),
          ...insertTestQuestions(db, schoolId, testId, questionIds),
          ...recordUsage(db, schoolId, 'class_test', testId, questionIds),
          touch(db, schoolId, testId),
        ]);
        return loadTest(db, schoolId, testId);
      });
      return c.json(routes.setTestQuestions.response.parse({ test, shortfalls: [] }));
    },
  );
