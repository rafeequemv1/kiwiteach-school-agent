import {
  type Answers,
  CreateExamBody,
  ExamParams,
  examRunning,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { createExam, examsWithCounts, loadExam, withNames } from '../exams/create-exam';
import { now } from '../exams/exam-info';
import { deletePaper, getKey, getPaper } from '../exams/paper-store';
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
    const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const exam = await loadExam(db, schoolId, examId);
      const [attempts, paper, key] = await Promise.all([
        db.query
          .selectFrom('online_exams as e')
          .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
          .selectAll('a')
          .where('e.school_id', '=', schoolId)
          .where('e.id', '=', examId)
          .orderBy('a.score', 'desc')
          .orderBy('a.started_at')
          .execute(),
        getPaper(c.env, examId),
        getKey(c.env, examId),
      ]);
      // Roster students of the exam's classes with no attempt yet.
      const notStarted = await db.query
        .selectFrom('school_students as s')
        .select(['s.name', 's.roll_number', 's.user_id'])
        .where('s.school_id', '=', schoolId)
        .where('s.class_id', 'in', (eb) =>
          eb
            .selectFrom('exam_classes as k')
            .select('k.class_id')
            .where('k.school_id', '=', schoolId)
            .where('k.exam_id', '=', examId),
        )
        .where((eb) =>
          eb.or([
            eb('s.user_id', 'is', null),
            eb(
              's.user_id',
              'not in',
              eb
                .selectFrom('online_exams as e')
                .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
                .select('a.user_id')
                .where('e.school_id', '=', schoolId)
                .where('e.id', '=', examId),
            ),
          ]),
        )
        .orderBy('s.roll_number')
        .orderBy('s.name')
        .limit(2000)
        .execute();
      const tally = new Map<string, { answered: number; correct: number }>();
      for (const a of attempts) {
        if (!a.answers) continue;
        for (const [id, chosen] of Object.entries(JSON.parse(a.answers) as Answers)) {
          const t = tally.get(id) ?? { answered: 0, correct: 0 };
          t.answered++;
          if (key?.answers[id] === chosen) t.correct++;
          tally.set(id, t);
        }
      }
      return {
        exam,
        students: attempts.map((a) => ({
          studentName: a.student_name,
          status: a.status,
          startedAt: a.started_at,
          deadline: a.deadline,
          submittedAt: a.submitted_at,
          submittedBy: a.submitted_by,
          score: a.score,
          correct: a.correct_count,
          wrong: a.wrong_count,
          unattempted: a.unattempted_count,
        })),
        notStarted: notStarted.map((n) => ({
          name: n.name,
          rollNumber: n.roll_number,
          joined: n.user_id !== null,
        })),
        questions: (paper ?? []).map((q, i) => ({
          questionId: q.id,
          number: i + 1,
          questionText: q.questionText.slice(0, 200),
          answered: tally.get(q.id)?.answered ?? 0,
          correct: tally.get(q.id)?.correct ?? 0,
        })),
      };
    });
    return c.json(routes.examResults.response.parse(result));
  })

  .delete(routes.deleteExam.path, validate('param', ExamParams), async (c) => {
    const { schoolId, examId } = c.req.valid('param');
    // Deleting throws away every student's result: school admins only, and
    // never while students may still be writing.
    await inSchool(c, schoolId, 'members.manage', async (db) => {
      const exam = await db.query
        .selectFrom('online_exams')
        .select(['opens_at', 'closes_at'])
        .where('school_id', '=', schoolId)
        .where('id', '=', examId)
        .executeTakeFirst();
      if (!exam) throw new ApiError(404, 'exam_not_found', 'Exam not found.');
      if (examRunning({ opensAt: exam.opens_at, closesAt: exam.closes_at }, now())) {
        throw new ApiError(409, 'exam_running', 'This exam is running; delete it after it closes.');
      }
      const deleted = await db.query
        .deleteFrom('online_exams')
        .where('school_id', '=', schoolId)
        .where('id', '=', examId)
        .executeTakeFirst();
      if (Number(deleted.numDeletedRows) === 0) {
        throw new ApiError(404, 'exam_not_found', 'Exam not found.');
      }
      await db.query
        .insertInto('audit_log')
        .values({
          school_id: schoolId,
          actor_id: c.var.user.id,
          action: 'exam.delete',
          target: examId,
          request_id: c.var.requestId,
        })
        .execute();
    });
    // Attempts still running find no key and record nothing.
    await deletePaper(c.env, examId);
    return c.json({ ok: true as const });
  });
