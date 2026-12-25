import {
  ReplaceQuery,
  routes,
  SetTestQuestionsBody,
  TestParams,
  TestQuestionParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { loadTest } from '../lib/class-test';
import { touch } from '../lib/class-test-checks';
import { replaceTestQuestion, setTestQuestions } from '../lib/class-test-edit';
import { forgetRemoved } from '../lib/question-usage';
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
      const test = await inSchool(c, schoolId, 'tests.write', (db) =>
        replaceTestQuestion(db, schoolId, testId, questionId, options),
      );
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
        db.query
          .deleteFrom('class_test_own_questions')
          .where('school_id', '=', schoolId)
          .where('test_id', '=', testId)
          .where('question_id', '=', questionId),
        forgetRemoved(db, schoolId, testId),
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
      const test = await inSchool(c, schoolId, 'tests.write', (db) =>
        setTestQuestions(db, schoolId, testId, questionIds),
      );
      return c.json(routes.setTestQuestions.response.parse({ test, shortfalls: [] }));
    },
  );
