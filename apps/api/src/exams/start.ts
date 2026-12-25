import type { TenantDb } from '@kiwiteach/db';
import { isWideKind, type PaperQuestion } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asUser, inSchool } from '../lib/tenant';
import type { AttemptView } from './attempt';
import { type AttemptRow, attemptObject, type ExamRow, now } from './exam-info';
import { shuffled } from './grade';
import { optionOrders, optionSeed } from './option-order';
import { getPaper } from './paper-store';

/** Who may start an exam, and starting its attempt object. */

type Ctx = Context<AppEnv>;

const notAssigned = () =>
  new ApiError(403, 'exam_not_assigned', 'This test is not set for you. Ask your teacher.');

/**
 * Refuses (403) anyone the exam is not for. Staff of the exam's school may
 * always try it. A student must be an active member of the school and, when
 * the exam is set for classes, on the roster of one of them. Knowing the code
 * alone is not enough.
 */
export async function requireAssigned(c: Ctx, exam: ExamRow): Promise<void> {
  const userId = c.var.user.id;
  const member = await asUser(c, (db) =>
    db.query
      .selectFrom('memberships')
      .select('role')
      .where('user_id', '=', userId)
      .where('school_id', '=', exam.school_id)
      .where('status', '=', 'active')
      .executeTakeFirst(),
  );
  if (!member) throw notAssigned();
  if (member.role !== 'student') return;
  await inSchool(c, exam.school_id, 'school.read', async (db) => {
    const set = await db.query
      .selectFrom('exam_classes')
      .select('class_id')
      .where('school_id', '=', exam.school_id)
      .where('exam_id', '=', exam.id)
      .executeTakeFirst();
    if (!set) return;
    const mine = await db.query
      .selectFrom('school_students')
      .select('id')
      .where('school_id', '=', exam.school_id)
      .where('user_id', '=', userId)
      .where('class_id', 'in', (eb) =>
        eb
          .selectFrom('exam_classes as k')
          .select('k.class_id')
          .where('k.school_id', '=', exam.school_id)
          .where('k.exam_id', '=', exam.id),
      )
      .executeTakeFirst();
    if (!mine) throw notAssigned();
  });
}

/**
 * Starts this user's attempt object, or returns it unchanged if it has started
 * already (begin() is idempotent), so it can be called again to repair an
 * attempt whose object never started.
 */
export async function beginAttempt(
  c: Ctx,
  exam: ExamRow,
  paper: PaperQuestion[],
  startedAt: number,
  deadline: number,
  attemptNo = 1,
): Promise<AttemptView> {
  const userId = c.var.user.id;
  const ids = paper.map((q) => q.id);
  const user = c.var.user;
  const optionsShuffled =
    exam.shuffle_options === 1
      ? optionOrders(await optionSeed(c.env.AUTH_SECRET, exam.id, userId, attemptNo), paper)
      : undefined;
  return attemptObject(c.env, exam.id, userId, attemptNo).begin({
    attemptNo,
    violationLimit: exam.violation_limit,
    examId: exam.id,
    userId,
    schoolId: exam.school_id,
    studentName: (user.displayName ?? user.email).slice(0, 200),
    startedAt,
    deadline,
    order: exam.shuffle ? shuffled(ids) : ids,
    optionCounts: Object.fromEntries(paper.map((q) => [q.id, q.options.length])),
    answerKinds: Object.fromEntries(
      paper.flatMap((q) => (isWideKind(q.kind) ? [[q.id, q.kind]] : [])),
    ),
    marking: { correct: exam.marks_correct, wrong: exam.marks_wrong },
    ...(optionsShuffled && { optionOrders: optionsShuffled }),
  });
}

/**
 * Starts try `attemptNo` (1, or a retake): the window must be open. The
 * object first, then D1: if this request fails between the two, the retry
 * finds the object started (begin() is idempotent, keeping the first
 * deadline) and records that. D1 never holds an attempt with no object.
 */
export async function startAttempt(c: Ctx, db: TenantDb, exam: ExamRow, attemptNo: number) {
  const user = c.var.user;
  const t = now();
  if (t < exam.opens_at) throw new ApiError(409, 'exam_not_open', 'This exam has not opened yet.');
  if (t >= exam.closes_at) throw new ApiError(409, 'exam_closed', 'This exam has closed.');
  const paper = await getPaper(c.env, exam.id);
  if (!paper) throw new ApiError(404, 'exam_not_found', 'This exam was deleted.');
  const deadline = Math.min(t + exam.duration_minutes * 60, exam.closes_at);
  const view = await beginAttempt(c, exam, paper, t, deadline, attemptNo);
  const row: AttemptRow = {
    exam_id: exam.id,
    user_id: user.id,
    attempt_no: attemptNo,
    school_id: exam.school_id,
    student_name: (user.displayName ?? user.email).slice(0, 200),
    status: 'in_progress',
    started_at: view.startedAt,
    deadline: view.deadline,
    submitted_at: null,
    submitted_by: null,
    score: null,
    correct_count: null,
    wrong_count: null,
    unattempted_count: null,
    answers: null,
    breakdown: null,
    fullscreen_exits: null,
    tab_switches: null,
    clipboard_events: null,
  };
  await db.query
    .insertInto('exam_attempts')
    .values({
      exam_id: row.exam_id,
      user_id: row.user_id,
      attempt_no: attemptNo,
      school_id: row.school_id,
      student_name: row.student_name,
      status: row.status,
      started_at: row.started_at,
      deadline: row.deadline,
    })
    .onConflict((oc) => oc.doNothing())
    .execute();
  return { row, view, paper };
}
