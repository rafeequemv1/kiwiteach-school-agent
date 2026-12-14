import {
  QUESTION_IMPORT_MAX_BYTES,
  QuestionImportBody,
  QuestionRehashBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { importQuestions } from '../lib/question-import';
import { listExams, rehashQuestions } from '../lib/question-store-admin';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The question store for operators (decision 0028): the exams, a JSON import
 * of papers or question sets, and filling in content hashes (rows copied by
 * migration 0094 have none until this runs). The work is in lib/.
 */

const OPERATOR = ['operator'] as const;

export const adminQuestionStoreRoutes = new Hono<AppEnv>()
  .get(routes.questionStoreExams.path, async (c) => {
    const exams = await asPlatform(c, OPERATOR, (db) => listExams(db));
    return c.json(routes.questionStoreExams.response.parse({ exams }));
  })

  .post(
    routes.questionStoreImport.path,
    // Exempt from the app-wide body limit (app.ts): a whole paper is bigger.
    bodyLimit({
      maxSize: QUESTION_IMPORT_MAX_BYTES,
      onError: (c) =>
        errorResponse(c, new ApiError(413, 'payload_too_large', 'Send the paper in parts.')),
    }),
    validate('json', QuestionImportBody),
    async (c) => {
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const result = await asPlatform(c, OPERATOR, (db) => importQuestions(db, body, userId));
      return c.json(routes.questionStoreImport.response.parse(result));
    },
  )

  .post(routes.questionStoreRehash.path, validate('json', QuestionRehashBody), async (c) => {
    const { exam, limit } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, (db) => rehashQuestions(db, exam, limit));
    return c.json(routes.questionStoreRehash.response.parse(result));
  });
