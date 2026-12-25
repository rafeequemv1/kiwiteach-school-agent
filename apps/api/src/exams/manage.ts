import type { TenantDb } from '@kiwiteach/db';
import { examRunning } from '@kiwiteach/shared';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { loadExam } from './create-exam';
import { now } from './exam-info';
import { deletePaper, getKey, getPaper } from './paper-store';
import { questionTally, studentResults } from './results';

/**
 * Following and changing a published online exam: its results, deleting it,
 * moving its window and when students see their scores. Shared by the online
 * exams routes and the AI chat's exam tools.
 */

/** An exam's results: each student's attempts, who has not started, and each question's tally. */
export async function examResults(env: Bindings, db: TenantDb, schoolId: string, examId: string) {
  const exam = await loadExam(db, schoolId, examId);
  const [attempts, paper, key] = await Promise.all([
    db.query
      .selectFrom('online_exams as e')
      .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
      .selectAll('a')
      .where('e.school_id', '=', schoolId)
      .where('e.id', '=', examId)
      .execute(),
    getPaper(env, examId),
    getKey(env, examId),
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
  const tally = questionTally(attempts, key?.answers);
  return {
    exam,
    students: studentResults(attempts, exam.questionCount),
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
}

async function examWindow(db: TenantDb, schoolId: string, examId: string) {
  const exam = await db.query
    .selectFrom('online_exams')
    .select(['id', 'name', 'opens_at', 'closes_at', 'duration_minutes', 'results'])
    .where('school_id', '=', schoolId)
    .where('id', '=', examId)
    .executeTakeFirst();
  if (!exam) throw new ApiError(404, 'exam_not_found', 'Exam not found.');
  return exam;
}

/** Students who have started the exam. */
async function startedCount(db: TenantDb, schoolId: string, examId: string) {
  const row = await db.query
    .selectFrom('online_exams as e')
    .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
    .select((eb) => eb.fn.count<number>('a.user_id').distinct().as('n'))
    .where('e.school_id', '=', schoolId)
    .where('e.id', '=', examId)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

/**
 * Deletes an exam and every result in it; never while students may still be
 * writing. The caller checks members.manage (school admins only).
 */
export async function deleteExam(
  env: Bindings,
  db: TenantDb,
  schoolId: string,
  examId: string,
  audit: { actorId: string; requestId: string },
) {
  const exam = await examWindow(db, schoolId, examId);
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
      actor_id: audit.actorId,
      action: 'exam.delete',
      target: examId,
      request_id: audit.requestId,
    })
    .execute();
  // Attempts still running find no key and record nothing.
  await deletePaper(env, examId);
  return { name: exam.name };
}

/** Whether an exam can be cancelled now, and how many students started it (for the card). */
export async function examForChange(db: TenantDb, schoolId: string, examId: string) {
  const exam = await examWindow(db, schoolId, examId);
  return { ...exam, started: await startedCount(db, schoolId, examId) };
}

/**
 * Moves an exam's window, and may change its duration. Only before it opens
 * and before anyone started it: a student's timer and saved answers depend on
 * the window they began in. Shared by the app's PATCH route and the AI chat's
 * reschedule tool.
 */
export async function rescheduleExam(
  db: TenantDb,
  schoolId: string,
  examId: string,
  opensAt: number,
  closesAt: number,
  durationMinutes?: number,
) {
  const exam = await examWindow(db, schoolId, examId);
  const t = now();
  if (exam.opens_at <= t || (await startedCount(db, schoolId, examId)) > 0) {
    throw new ApiError(
      409,
      'exam_started',
      'This exam has already opened; publish the test again for a new time.',
    );
  }
  if (closesAt <= opensAt || closesAt <= t) {
    throw new ApiError(400, 'invalid_input', 'The exam must close after it opens.');
  }
  const duration = durationMinutes ?? exam.duration_minutes;
  if (closesAt - opensAt < duration * 60) {
    throw new ApiError(400, 'invalid_input', 'The window is shorter than the exam.');
  }
  await db.query
    .updateTable('online_exams')
    .set({ opens_at: opensAt, closes_at: closesAt, duration_minutes: duration })
    .where('school_id', '=', schoolId)
    .where('id', '=', examId)
    .execute();
  return { id: exam.id, name: exam.name, opensAt, closesAt, durationMinutes: duration };
}

/** When students see their scores: as they submit ("on_submit") or once the exam closes. */
export async function setResultsMode(
  db: TenantDb,
  schoolId: string,
  examId: string,
  results: 'on_submit' | 'after_close',
) {
  const exam = await examWindow(db, schoolId, examId);
  await db.query
    .updateTable('online_exams')
    .set({ results })
    .where('school_id', '=', schoolId)
    .where('id', '=', examId)
    .execute();
  return { id: exam.id, name: exam.name, results };
}
