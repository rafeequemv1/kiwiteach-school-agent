import type { TenantDb } from '@kiwiteach/db';
import {
  type Answers,
  AttemptParams,
  type AttemptStatus,
  CodeParams,
  type PaperQuestion,
  routes,
  SaveAnswersBody,
} from '@kiwiteach/shared';
import type { Context } from 'hono';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import type { AttemptView } from '../exams/attempt';
import {
  type AttemptRow,
  attemptObject,
  attemptStatus,
  EXAM_COLUMNS,
  type ExamRow,
  examByCode,
  examInfo,
  myAttempt,
  now,
  resultsReleased,
} from '../exams/exam-info';
import { shuffled } from '../exams/grade';
import { getKey, getPaper } from '../exams/paper-store';
import { asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Online exams, for students: join with a code, start, autosave, submit, and
 * see the result once released. While an exam runs, saves and submits go
 * straight to the attempt's Durable Object and never touch D1.
 */

type Ctx = Context<AppEnv>;

/** The attempt as its Durable Object sees it (it knows first when time is up). */
function viewStatus(exam: ExamRow, view: AttemptView): AttemptStatus {
  const f = view.final;
  return {
    status: f ? 'submitted' : 'in_progress',
    startedAt: view.startedAt,
    deadline: view.deadline,
    submittedAt: f?.submittedAt ?? null,
    result:
      f && resultsReleased(exam)
        ? {
            score: f.score,
            maxScore: f.maxScore,
            correct: f.correct,
            wrong: f.wrong,
            unattempted: f.unattempted,
          }
        : null,
  };
}

async function session(
  c: Ctx,
  exam: ExamRow,
  row: AttemptRow,
  view?: AttemptView | null,
  loaded?: PaperQuestion[],
) {
  const current = view ?? (await attemptObject(c.env, exam.id, c.var.user.id).view());
  // A cleared object (long after grading): D1 holds the result.
  if (!current) {
    return {
      exam: examInfo(exam),
      attempt: attemptStatus(exam, row),
      questions: [],
      answers: {},
      now: now(),
    };
  }
  const attempt = viewStatus(exam, current);
  if (attempt.status === 'submitted') {
    return { exam: examInfo(exam), attempt, questions: [], answers: {}, now: now() };
  }
  const paper = loaded ?? (await getPaper(c.env, exam.id));
  if (!paper) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
  const byId = new Map(paper.map((q) => [q.id, q]));
  const questions = current.order.flatMap((id) => byId.get(id) ?? []);
  return { exam: examInfo(exam), attempt, questions, answers: current.answers, now: now() };
}

/** The exam behind one of this student's attempts, or 404. */
async function examOfAttempt(db: TenantDb, examId: string): Promise<ExamRow> {
  const exam = await db.query
    .selectFrom('exam_attempts as a')
    .innerJoin('online_exams as e', 'e.id', 'a.exam_id')
    .select(EXAM_COLUMNS)
    .where('a.user_id', '=', db.scope.userId)
    .where('a.exam_id', '=', examId)
    .executeTakeFirst();
  if (!exam) throw new ApiError(404, 'attempt_not_found', 'You have not started this exam.');
  return exam;
}

const SAVE_ERRORS = {
  not_started: [404, 'attempt_not_found', 'You have not started this exam.'],
  time_up: [409, 'time_up', 'Time is up for this exam.'],
  already_submitted: [409, 'already_submitted', 'This exam was already submitted.'],
} as const;

export const onlineTestRoutes = new Hono<AppEnv>()
  .get(routes.myExams.path, async (c) => {
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('exam_attempts as a')
        .innerJoin('online_exams as e', 'e.id', 'a.exam_id')
        .select(EXAM_COLUMNS)
        .select([
          'a.exam_id',
          'a.user_id',
          'a.school_id',
          'a.student_name',
          'a.status',
          'a.started_at',
          'a.deadline',
          'a.submitted_at',
          'a.submitted_by',
          'a.score',
          'a.correct_count',
          'a.wrong_count',
          'a.unattempted_count',
          'a.answers',
          'a.breakdown',
        ])
        .where('a.user_id', '=', c.var.user.id)
        .orderBy('a.started_at', 'desc')
        .limit(100)
        .execute(),
    );
    const exams = rows.map((r) => ({ exam: examInfo(r), attempt: attemptStatus(r, r) }));
    return c.json(routes.myExams.response.parse({ exams, now: now() }));
  })

  .get(routes.examLobby.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const row = await myAttempt(db, exam.id);
      return { exam: examInfo(exam), attempt: row ? attemptStatus(exam, row) : null, now: now() };
    });
    return c.json(routes.examLobby.response.parse(body));
  })

  .post(routes.startExam.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const user = c.var.user;
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const existing = await myAttempt(db, exam.id);
      if (existing) return session(c, exam, existing);
      const t = now();
      if (t < exam.opens_at)
        throw new ApiError(409, 'exam_not_open', 'This exam has not opened yet.');
      if (t >= exam.closes_at) throw new ApiError(409, 'exam_closed', 'This exam has closed.');
      const paper = await getPaper(c.env, exam.id);
      if (!paper) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
      const ids = paper.map((q) => q.id);
      const deadline = Math.min(t + exam.duration_minutes * 60, exam.closes_at);
      const row: AttemptRow = {
        exam_id: exam.id,
        user_id: user.id,
        school_id: exam.school_id,
        student_name: (user.displayName ?? user.email).slice(0, 200),
        status: 'in_progress',
        started_at: t,
        deadline,
        submitted_at: null,
        submitted_by: null,
        score: null,
        correct_count: null,
        wrong_count: null,
        unattempted_count: null,
        answers: null,
        breakdown: null,
      };
      await db.query
        .insertInto('exam_attempts')
        .values({
          exam_id: row.exam_id,
          user_id: row.user_id,
          school_id: row.school_id,
          student_name: row.student_name,
          status: row.status,
          started_at: row.started_at,
          deadline: row.deadline,
        })
        .onConflict((oc) => oc.doNothing())
        .execute();
      // begin() is idempotent: a double click gets the same attempt and deadline.
      const view = await attemptObject(c.env, exam.id, user.id).begin({
        examId: exam.id,
        userId: user.id,
        startedAt: t,
        deadline,
        order: exam.shuffle ? shuffled(ids) : ids,
        optionCounts: Object.fromEntries(paper.map((q) => [q.id, q.options.length])),
        marking: { correct: exam.marks_correct, wrong: exam.marks_wrong },
      });
      return session(c, exam, row, view, paper);
    });
    return c.json(routes.startExam.response.parse(body));
  })

  .get(routes.examSession.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const row = await myAttempt(db, exam.id);
      if (!row) throw new ApiError(404, 'attempt_not_found', 'You have not started this exam.');
      return session(c, exam, row);
    });
    return c.json(routes.examSession.response.parse(body));
  })

  .get(routes.examReview.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const row = await myAttempt(db, exam.id);
      const status = row ? attemptStatus(exam, row) : null;
      if (!row || !status?.result) {
        throw new ApiError(409, 'results_not_ready', 'Results for this exam are not out yet.');
      }
      const [paper, key] = await Promise.all([getPaper(c.env, exam.id), getKey(c.env, exam.id)]);
      if (!paper || !key) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
      const answers = (row.answers ? JSON.parse(row.answers) : {}) as Answers;
      return {
        exam: examInfo(exam),
        result: status.result,
        questions: paper.map((q) => ({
          ...q,
          correctIndex: key.answers[q.id] ?? null,
          explanation: key.explanations[q.id] ?? null,
          topicTag: null,
          chosen: answers[q.id] ?? null,
        })),
      };
    });
    return c.json(routes.examReview.response.parse(body));
  })

  .post(
    routes.saveAnswers.path,
    validate('param', AttemptParams),
    validate('json', SaveAnswersBody),
    async (c) => {
      const { examId } = c.req.valid('param');
      const { answers } = c.req.valid('json');
      const saved = await attemptObject(c.env, examId, c.var.user.id).save(answers);
      if (!saved.ok) {
        const [status, code, message] = SAVE_ERRORS[saved.code];
        throw new ApiError(status, code, message);
      }
      return c.json(routes.saveAnswers.response.parse(saved));
    },
  )

  .post(routes.submitExam.path, validate('param', AttemptParams), async (c) => {
    const { examId } = c.req.valid('param');
    const userId = c.var.user.id;
    const view = await attemptObject(c.env, examId, userId).submit();
    if (!view) throw new ApiError(404, 'attempt_not_found', 'You have not started this exam.');
    const exam = await asUser(c, (db) => examOfAttempt(db, examId));
    return c.json(routes.submitExam.response.parse(viewStatus(exam, view)));
  });
