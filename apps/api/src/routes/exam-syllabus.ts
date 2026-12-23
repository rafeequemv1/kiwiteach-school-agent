import { ExamSyllabusParams, OutOfSyllabusQuery, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { listSyllabuses, outOfSyllabusPage, syllabusDetail } from '../lib/exam-syllabus';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** Each exam's syllabus by year, and its questions, for operators (Admin > Syllabus). Read-only. */

const OPERATOR = ['operator'] as const;

export const examSyllabusApiRoutes = new Hono<AppEnv>()
  .get(routes.examSyllabuses.path, async (c) => {
    const syllabuses = await asPlatform(c, OPERATOR, listSyllabuses);
    return c.json(routes.examSyllabuses.response.parse({ syllabuses }));
  })

  .get(routes.examSyllabus.path, validate('param', ExamSyllabusParams), async (c) => {
    const { syllabusId } = c.req.valid('param');
    const body = await asPlatform(c, OPERATOR, (db) => syllabusDetail(db, syllabusId));
    return c.json(routes.examSyllabus.response.parse(body));
  })

  .get(
    routes.outOfSyllabusQuestions.path,
    validate('param', ExamSyllabusParams),
    validate('query', OutOfSyllabusQuery),
    async (c) => {
      const { syllabusId } = c.req.valid('param');
      const paging = c.req.valid('query');
      const body = await asPlatform(c, OPERATOR, (db) => outOfSyllabusPage(db, syllabusId, paging));
      return c.json(routes.outOfSyllabusQuestions.response.parse(body));
    },
  );
