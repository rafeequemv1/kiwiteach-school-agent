import type { AttemptStatus, PaperQuestion } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import type { AttemptView } from './attempt';
import {
  type AttemptRow,
  attemptObject,
  attemptStatus,
  type ExamRow,
  examInfo,
  now,
  resultsReleased,
} from './exam-info';
import { inShownOrder, toShown } from './option-order';
import { getPaper } from './paper-store';
import { beginAttempt } from './start';

/** A student's running or finished attempt, as the exam page loads it. */

type Ctx = Context<AppEnv>;

/** The attempt as its Durable Object sees it (it knows first when time is up). */
export function viewStatus(exam: ExamRow, view: AttemptView, attemptNo: number): AttemptStatus {
  const f = view.final;
  return {
    attemptNo,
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
            ...(f.partial && { partial: f.partial }),
          }
        : null,
  };
}

export async function session(
  c: Ctx,
  exam: ExamRow,
  row: AttemptRow,
  view?: AttemptView | null,
  loaded?: PaperQuestion[],
) {
  const n = row.attempt_no;
  let current = view ?? (await attemptObject(c.env, exam.id, c.var.user.id, n).view());
  let paper = loaded;
  // Started in D1 but the object never began (an older start failed half way):
  // begin it now with the recorded deadline. Past the deadline it grades at once.
  if (!current && row.status === 'in_progress') {
    paper ??= (await getPaper(c.env, exam.id)) ?? undefined;
    if (!paper) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
    current = await beginAttempt(c, exam, paper, row.started_at, row.deadline, n);
  }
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
  const attempt = viewStatus(exam, current, n);
  if (attempt.status === 'submitted') {
    return { exam: examInfo(exam), attempt, questions: [], answers: {}, now: now() };
  }
  paper ??= (await getPaper(c.env, exam.id)) ?? undefined;
  if (!paper) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
  const byId = new Map(paper.map((q) => [q.id, q]));
  // With shuffled options, the student sees (and answers in) their own option order.
  const orders = current.optionOrders;
  const questions = current.order.flatMap((id) => {
    const q = byId.get(id);
    return q ? [inShownOrder(q, orders?.[id])] : [];
  });
  const answers = orders ? toShown(current.answers, orders) : current.answers;
  return { exam: examInfo(exam), attempt, questions, answers, now: now() };
}

/** True once the latest attempt is handed in (the object knows before D1 does). */
export async function handedIn(c: Ctx, exam: ExamRow, row: AttemptRow): Promise<boolean> {
  if (row.status === 'submitted') return true;
  const view = await attemptObject(c.env, exam.id, c.var.user.id, row.attempt_no).view();
  return view?.final != null;
}
