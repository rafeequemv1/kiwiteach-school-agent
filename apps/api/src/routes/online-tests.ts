import type { TenantDb } from '@kiwiteach/db';
import {
  type Answers,
  AttemptParams,
  AttemptQuery,
  type AttemptStatus,
  CodeParams,
  RetakeBody,
  routes,
  SaveAnswersBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import {
  answersAt,
  attemptObject,
  attemptStatus,
  EXAM_COLUMNS,
  type ExamRow,
  examByCode,
  examInfo,
  myAttempt,
  myAttempts,
  now,
} from '../exams/exam-info';
import { inShownOrder, optionOrders, optionSeed, shownIndex } from '../exams/option-order';
import { getKey, getPaper } from '../exams/paper-store';
import { handedIn, session, viewStatus } from '../exams/session';
import { requireAssigned, startAttempt } from '../exams/start';
import { asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Online exams, for students: join with a code, start, autosave, submit, see
 * the result once released, and retake when the teacher allows it. While an
 * exam runs, saves and submits go straight to the attempt's Durable Object
 * and never touch D1.
 */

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

/** Best released score across attempts, or null. */
function best(statuses: AttemptStatus[]): number | null {
  const scores = statuses.flatMap((s) => (s.result ? [s.result.score] : []));
  return scores.length ? Math.max(...scores) : null;
}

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
          'a.attempt_no',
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
          'a.fullscreen_exits',
          'a.tab_switches',
          'a.clipboard_events',
        ])
        .where('a.user_id', '=', c.var.user.id)
        .orderBy('a.started_at', 'desc')
        .orderBy('a.attempt_no', 'desc')
        .limit(300)
        .execute(),
    );
    // One entry per exam: its latest attempt (rows come newest first), and the best score.
    const byExam = new Map<string, { exam: ExamRow; statuses: AttemptStatus[] }>();
    for (const r of rows) {
      const entry = byExam.get(r.exam_id) ?? { exam: r, statuses: [] };
      entry.statuses.push(attemptStatus(r, r));
      byExam.set(r.exam_id, entry);
    }
    const exams = [...byExam.values()].slice(0, 100).map(({ exam, statuses }) => ({
      exam: examInfo(exam),
      attempt: statuses[0] as AttemptStatus,
      bestScore: best(statuses),
    }));
    return c.json(routes.myExams.response.parse({ exams, now: now() }));
  })

  .get(routes.examLobby.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const rows = await myAttempts(db, exam.id);
      const attempts = rows.map((r) => attemptStatus(exam, r));
      const latest = rows[0];
      const t = now();
      const canRetake =
        latest !== undefined &&
        latest.attempt_no < exam.max_attempts &&
        t >= exam.opens_at &&
        t < exam.closes_at &&
        (await handedIn(c, exam, latest));
      return { exam: examInfo(exam), attempt: attempts[0] ?? null, attempts, canRetake, now: t };
    });
    return c.json(routes.examLobby.response.parse(body));
  })

  .post(routes.startExam.path, validate('param', CodeParams), async (c) => {
    const { code } = c.req.valid('param');
    const body = await asUser(c, async (db) => {
      const exam = await examByCode(db, code);
      const existing = await myAttempt(db, exam.id);
      if (existing) return session(c, exam, existing);
      await requireAssigned(c, exam);
      const { row, view, paper } = await startAttempt(c, db, exam, 1);
      return session(c, exam, row, view, paper);
    });
    return c.json(routes.startExam.response.parse(body));
  })

  .post(
    routes.retakeExam.path,
    validate('param', CodeParams),
    validate('json', RetakeBody),
    async (c) => {
      const { code } = c.req.valid('param');
      const { attemptNo } = c.req.valid('json');
      const body = await asUser(c, async (db) => {
        const exam = await examByCode(db, code);
        const rows = await myAttempts(db, exam.id);
        // Asked twice (a double click, a retry): the same retake.
        const same = rows.find((r) => r.attempt_no === attemptNo);
        if (same) return session(c, exam, same);
        const latest = rows[0];
        if (!latest || latest.attempt_no !== attemptNo - 1) {
          throw new ApiError(409, 'retake_not_allowed', 'Finish your current attempt first.');
        }
        if (attemptNo > exam.max_attempts) {
          throw new ApiError(409, 'no_attempts_left', 'You have used every attempt at this test.');
        }
        if (!(await handedIn(c, exam, latest))) {
          throw new ApiError(409, 'retake_not_allowed', 'Finish your current attempt first.');
        }
        await requireAssigned(c, exam);
        const { row, view, paper } = await startAttempt(c, db, exam, attemptNo);
        return session(c, exam, row, view, paper);
      });
      return c.json(routes.retakeExam.response.parse(body));
    },
  )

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

  .get(
    routes.examReview.path,
    validate('param', CodeParams),
    validate('query', AttemptQuery),
    async (c) => {
      const { code } = c.req.valid('param');
      const { attempt } = c.req.valid('query');
      const body = await asUser(c, async (db) => {
        const exam = await examByCode(db, code);
        const rows = await myAttempts(db, exam.id);
        const row = attempt === undefined ? rows[0] : rows.find((r) => r.attempt_no === attempt);
        const status = row ? attemptStatus(exam, row) : null;
        if (!row || !status?.result) {
          throw new ApiError(409, 'results_not_ready', 'Results for this exam are not out yet.');
        }
        // Scores may show on submit, but the key waits until no one can still be
        // writing: a student who finished early must not pass answers on.
        const shownAt = answersAt(exam);
        const withKey = now() >= shownAt;
        const [paper, key] = await Promise.all([
          getPaper(c.env, exam.id),
          withKey ? getKey(c.env, exam.id) : null,
        ]);
        if (!paper || (withKey && !key)) {
          throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
        }
        const answers = (row.answers ? JSON.parse(row.answers) : {}) as Answers;
        // Stored answers and the key use the published order; show both in the
        // order this attempt saw (the same seed as when it started).
        const orders =
          exam.shuffle_options === 1
            ? optionOrders(
                await optionSeed(c.env.AUTH_SECRET, exam.id, c.var.user.id, row.attempt_no),
                paper,
              )
            : {};
        const shown = (id: string, i: number | undefined) =>
          i === undefined ? null : shownIndex(orders[id], i);
        return {
          exam: examInfo(exam),
          attemptNo: row.attempt_no,
          result: status.result,
          answersAt: shownAt,
          questions: paper.map((q) => ({
            ...inShownOrder(q, orders[q.id]),
            correctIndex: shown(q.id, key?.answers[q.id]),
            explanation: key?.explanations[q.id] ?? null,
            topicTag: null,
            chosen: shown(q.id, answers[q.id]),
          })),
        };
      });
      return c.json(routes.examReview.response.parse(body));
    },
  )

  .post(
    routes.saveAnswers.path,
    validate('param', AttemptParams),
    validate('json', SaveAnswersBody),
    async (c) => {
      const { examId } = c.req.valid('param');
      const { answers, attempt, integrity } = c.req.valid('json');
      const object = attemptObject(c.env, examId, c.var.user.id, attempt);
      const saved = await object.save(answers, integrity);
      if (!saved.ok) {
        const [status, code, message] = SAVE_ERRORS[saved.code];
        throw new ApiError(status, code, message);
      }
      return c.json(routes.saveAnswers.response.parse(saved));
    },
  )

  .post(
    routes.submitExam.path,
    validate('param', AttemptParams),
    validate('query', AttemptQuery),
    async (c) => {
      const { examId } = c.req.valid('param');
      const n = c.req.valid('query').attempt ?? 1;
      const view = await attemptObject(c.env, examId, c.var.user.id, n).submit();
      if (!view) throw new ApiError(404, 'attempt_not_found', 'You have not started this exam.');
      const exam = await asUser(c, (db) => examOfAttempt(db, examId));
      return c.json(routes.submitExam.response.parse(viewStatus(exam, view, n)));
    },
  );
