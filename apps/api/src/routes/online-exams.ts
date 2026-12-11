import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  type Answers,
  CreateExamBody,
  ExamParams,
  type ExamSummary,
  examRunning,
  MAX_EXAM_QUESTIONS,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { EXAM_COLUMNS, type ExamRow, newExamCode, now } from '../exams/exam-info';
import { deletePaper, getKey, getPaper, putPaper, splitPaper } from '../exams/paper-store';
import { inChunks } from '../lib/chunks';
import { creatorNames, loadTest } from '../lib/class-test';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Online exams, for a school's teachers: publish a class test as a timed exam,
 * follow who started and finished, see results, delete. Students take exams
 * through routes/online-tests.ts.
 */

type Counted = ExamRow & { started: number | string | bigint; submitted: number | string | bigint };

function summary(
  e: Counted,
  names: Map<string, string | null>,
  classes: Map<string, string[]>,
): ExamSummary {
  return {
    id: e.id,
    name: e.name,
    code: e.code,
    testId: e.test_id,
    opensAt: e.opens_at,
    closesAt: e.closes_at,
    durationMinutes: e.duration_minutes,
    marksCorrect: e.marks_correct,
    marksWrong: e.marks_wrong,
    shuffle: e.shuffle === 1,
    results: e.results,
    questionCount: e.question_count,
    maxScore: e.question_count * e.marks_correct,
    createdBy: names.get(e.created_by) ?? null,
    createdAt: e.created_at,
    classIds: classes.get(e.id) ?? [],
    started: Number(e.started),
    submitted: Number(e.submitted),
  };
}

/** The school's exams with how many students started and finished each. */
function examsWithCounts(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('online_exams as e')
    .leftJoin('exam_attempts as a', 'a.exam_id', 'e.id')
    .select((eb) => [
      ...EXAM_COLUMNS,
      eb.fn.count<number>('a.user_id').as('started'),
      eb.fn.count<number>('a.submitted_at').as('submitted'),
    ])
    .where('e.school_id', '=', schoolId)
    .groupBy('e.id');
}

async function withNames(db: TenantDb, schoolId: string, rows: Counted[]) {
  const [names, links] = await Promise.all([
    creatorNames(
      db,
      schoolId,
      rows.map((r) => r.created_by),
    ),
    // Only the links of these exams; the primary key (exam_id, class_id) serves it.
    inChunks(
      rows.map((r) => r.id),
      (part) =>
        db.query
          .selectFrom('exam_classes')
          .select(['exam_id', 'class_id'])
          .where('school_id', '=', schoolId)
          .where('exam_id', 'in', part)
          .execute(),
    ),
  ]);
  const classes = new Map<string, string[]>();
  for (const l of links) classes.set(l.exam_id, [...(classes.get(l.exam_id) ?? []), l.class_id]);
  return rows.map((r) => summary(r, names, classes));
}

async function loadExam(db: TenantDb, schoolId: string, examId: string) {
  const row = await examsWithCounts(db, schoolId).where('e.id', '=', examId).executeTakeFirst();
  if (!row) throw new ApiError(404, 'exam_not_found', 'Exam not found.');
  const [exam] = await withNames(db, schoolId, [row]);
  return exam as ExamSummary;
}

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
      if (body.closesAt <= now()) {
        throw new ApiError(400, 'invalid_input', 'The exam must close in the future.', {
          details: { closesAt: ['The exam must close in the future.'] },
        });
      }
      const userId = c.var.user.id;
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const test = await loadTest(db, schoolId, body.testId);
        // Only questions with a right answer can be graded.
        const gradable = test.questions.filter(
          (q) => q.correctIndex !== null && q.correctIndex < q.options.length,
        );
        if (gradable.length === 0) {
          throw new ApiError(
            409,
            'no_gradable_questions',
            'None of these questions has an answer.',
          );
        }
        if (gradable.length > MAX_EXAM_QUESTIONS) {
          throw new ApiError(
            409,
            'too_many_questions',
            `An online exam can have at most ${MAX_EXAM_QUESTIONS} questions.`,
          );
        }
        const classIds = [...new Set(body.classIds)];
        if (classIds.length > 0) {
          const found = await db.query
            .selectFrom('school_classes')
            .select('id')
            .where('school_id', '=', schoolId)
            .where('id', 'in', classIds)
            .execute();
          if (found.length !== classIds.length) {
            throw new ApiError(404, 'class_not_found', 'One of those classes no longer exists.');
          }
        }
        const school = await db.query
          .selectFrom('schools')
          .select('name')
          .where('id', '=', schoolId)
          .executeTakeFirstOrThrow();
        const examId = crypto.randomUUID();
        const { paper, key } = splitPaper(gradable);
        await putPaper(c.env, examId, paper, key);
        // Codes are random; on the rare clash, draw another.
        for (let tries = 0; ; tries++) {
          try {
            await db.query
              .insertInto('online_exams')
              .values({
                id: examId,
                school_id: schoolId,
                created_by: userId,
                test_id: test.id,
                name: body.name,
                school_name: school.name,
                code: newExamCode(),
                opens_at: body.opensAt,
                closes_at: body.closesAt,
                duration_minutes: body.durationMinutes,
                marks_correct: body.marksCorrect,
                marks_wrong: body.marksWrong,
                shuffle: body.shuffle ? 1 : 0,
                results: body.results,
                question_count: gradable.length,
              })
              .execute();
            if (classIds.length > 0) {
              await db.query
                .insertInto('exam_classes')
                .values(
                  classIds.map((id) => ({ exam_id: examId, class_id: id, school_id: schoolId })),
                )
                .execute();
            }
            break;
          } catch (err) {
            if (tries >= 2 || constraintOf(err)?.kind !== 'unique') {
              await deletePaper(c.env, examId);
              throw err;
            }
          }
        }
        return {
          exam: await loadExam(db, schoolId, examId),
          skipped: test.questions.length - gradable.length,
        };
      });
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
