import type { PaperQuestion } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asUser, inSchool } from '../lib/tenant';
import type { AttemptView } from './attempt';
import { attemptObject, type ExamRow } from './exam-info';
import { shuffled } from './grade';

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
export function beginAttempt(
  c: Ctx,
  exam: ExamRow,
  paper: PaperQuestion[],
  startedAt: number,
  deadline: number,
): Promise<AttemptView> {
  const userId = c.var.user.id;
  const ids = paper.map((q) => q.id);
  const user = c.var.user;
  return attemptObject(c.env, exam.id, userId).begin({
    examId: exam.id,
    userId,
    schoolId: exam.school_id,
    studentName: (user.displayName ?? user.email).slice(0, 200),
    startedAt,
    deadline,
    order: exam.shuffle ? shuffled(ids) : ids,
    optionCounts: Object.fromEntries(paper.map((q) => [q.id, q.options.length])),
    marking: { correct: exam.marks_correct, wrong: exam.marks_wrong },
  });
}
