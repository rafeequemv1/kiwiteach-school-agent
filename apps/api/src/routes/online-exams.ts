import {
  CreateExamBody,
  DuplicateExamBody,
  ExamParams,
  MoveExamBody,
  routes,
  SchoolParams,
  UpdateExamWindowBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { createExam, examsWithCounts, loadExam, withNames } from '../exams/create-exam';
import { duplicateExam, moveExam } from '../exams/exam-folders';
import { now } from '../exams/exam-info';
import { deleteExam, examResults, rescheduleExam } from '../exams/manage';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Online exams, for a school's teachers: publish a class test as a timed exam,
 * follow who started and finished, see results, delete. Students take exams
 * through routes/online-tests.ts.
 */

export const onlineExamRoutes = new Hono<AppEnv>()
  .get(routes.onlineExams.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const exams = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const rows = await examsWithCounts(db, schoolId)
        .orderBy('e.opens_at', 'desc')
        .limit(200)
        .execute();
      return withNames(db, schoolId, rows);
    });
    return c.json(routes.onlineExams.response.parse({ exams }));
  })

  .post(
    routes.createExam.path,
    validate('param', SchoolParams),
    validate('json', CreateExamBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const result = await inSchool(c, schoolId, 'tests.write', (db) =>
        createExam(c.env, db, schoolId, c.var.user.id, body),
      );
      return c.json(routes.createExam.response.parse(result), 201);
    },
  )

  .get(routes.examResults.path, validate('param', ExamParams), async (c) => {
    const { schoolId, examId } = c.req.valid('param');
    const result = await inSchool(c, schoolId, 'tests.write', (db) =>
      examResults(c.env, db, schoolId, examId),
    );
    return c.json(routes.examResults.response.parse(result));
  })

  /**
   * A new window or duration, as the AI chat's reschedule tool does: only
   * before the exam opens and before anyone started it.
   */
  .patch(
    routes.updateExamWindow.path,
    validate('param', ExamParams),
    validate('json', UpdateExamWindowBody),
    async (c) => {
      const { schoolId, examId } = c.req.valid('param');
      const { opensAt, closesAt, durationMinutes } = c.req.valid('json');
      const exam = await inSchool(c, schoolId, 'tests.write', async (db) => {
        await rescheduleExam(
          db,
          schoolId,
          examId,
          Math.max(opensAt, now()),
          closesAt,
          durationMinutes,
        );
        return loadExam(db, schoolId, examId);
      });
      return c.json(routes.updateExamWindow.response.parse({ exam }));
    },
  )

  .patch(
    routes.moveExam.path,
    validate('param', ExamParams),
    validate('json', MoveExamBody),
    async (c) => {
      const { schoolId, examId } = c.req.valid('param');
      const { folderId } = c.req.valid('json');
      const exam = await inSchool(c, schoolId, 'tests.write', async (db) => {
        await moveExam(db, schoolId, examId, folderId);
        return loadExam(db, schoolId, examId);
      });
      return c.json(routes.moveExam.response.parse({ exam }));
    },
  )

  .post(
    routes.duplicateExam.path,
    validate('param', ExamParams),
    validate('json', DuplicateExamBody),
    async (c) => {
      const { schoolId, examId } = c.req.valid('param');
      const body = c.req.valid('json');
      const exam = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const id = await duplicateExam(c.env, db, schoolId, c.var.user.id, examId, body);
        return loadExam(db, schoolId, id);
      });
      return c.json(routes.duplicateExam.response.parse({ exam, skipped: 0 }), 201);
    },
  )

  .delete(routes.deleteExam.path, validate('param', ExamParams), async (c) => {
    const { schoolId, examId } = c.req.valid('param');
    // Deleting throws away every student's result: school admins only, and
    // never while students may still be writing.
    await inSchool(c, schoolId, 'members.manage', (db) =>
      deleteExam(c.env, db, schoolId, examId, {
        actorId: c.var.user.id,
        requestId: c.var.requestId,
      }),
    );
    return c.json({ ok: true as const });
  });
