import type { ExamAttemptsTable, OnlineExamsTable, TenantDb } from '@kiwiteach/db';
import {
  type AttemptStatus,
  EXAM_CODE_ALPHABET,
  EXAM_CODE_LENGTH,
  EXAM_GRACE_SECONDS,
  type ExamInfo,
  type Integrity,
} from '@kiwiteach/shared';
import type { Selectable } from 'kysely';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { randomBelow } from './grade';

/** Reading online exams and attempts, shared by the teacher and student routes. */

export type ExamRow = Selectable<OnlineExamsTable>;
export type AttemptRow = Selectable<ExamAttemptsTable>;

export const EXAM_COLUMNS = [
  'e.id',
  'e.school_id',
  'e.created_by',
  'e.test_id',
  'e.name',
  'e.school_name',
  'e.code',
  'e.opens_at',
  'e.closes_at',
  'e.duration_minutes',
  'e.marks_correct',
  'e.marks_wrong',
  'e.shuffle',
  'e.results',
  'e.question_count',
  'e.created_at',
  'e.max_attempts',
  'e.require_fullscreen',
  'e.violation_limit',
  'e.shuffle_options',
  'e.folder_id',
] as const;

export const now = () => Math.floor(Date.now() / 1000);

export function newExamCode(): string {
  let code = '';
  for (let i = 0; i < EXAM_CODE_LENGTH; i++) {
    code += EXAM_CODE_ALPHABET[randomBelow(EXAM_CODE_ALPHABET.length)];
  }
  return code;
}

export function examInfo(e: ExamRow): ExamInfo {
  return {
    id: e.id,
    code: e.code,
    name: e.name,
    schoolName: e.school_name,
    opensAt: e.opens_at,
    closesAt: e.closes_at,
    durationMinutes: e.duration_minutes,
    questionCount: e.question_count,
    maxScore: e.question_count * e.marks_correct,
    marksCorrect: e.marks_correct,
    marksWrong: e.marks_wrong,
    results: e.results,
    maxAttempts: e.max_attempts,
    requireFullscreen: e.require_fullscreen === 1,
    violationLimit: e.violation_limit,
  };
}

/** Results show on submit, or once the window has closed, as the teacher chose. */
export function resultsReleased(e: ExamRow, t = now()): boolean {
  return e.results === 'on_submit' || t >= e.closes_at;
}

/**
 * When students may see right answers and explanations: once no one can still
 * be writing (the close plus the save grace), even when scores show on submit.
 */
export function answersAt(e: ExamRow): number {
  return e.closes_at + EXAM_GRACE_SECONDS;
}

/**
 * Partly right questions of a graded attempt. They are not stored: they are
 * what the right, wrong and blank counts leave of the exam's questions.
 */
export function partialOf(questionCount: number, a: AttemptRow): { partial?: number } {
  if (a.correct_count === null) return {};
  const counted = a.correct_count + (a.wrong_count ?? 0) + (a.unattempted_count ?? 0);
  return questionCount > counted ? { partial: questionCount - counted } : {};
}

export function attemptStatus(e: ExamRow, a: AttemptRow): AttemptStatus {
  const graded = a.status === 'submitted' && a.score !== null;
  return {
    attemptNo: a.attempt_no,
    status: a.status,
    startedAt: a.started_at,
    deadline: a.deadline,
    submittedAt: a.submitted_at,
    result:
      graded && resultsReleased(e)
        ? {
            score: a.score ?? 0,
            maxScore: e.question_count * e.marks_correct,
            correct: a.correct_count ?? 0,
            wrong: a.wrong_count ?? 0,
            unattempted: a.unattempted_count ?? 0,
            ...partialOf(e.question_count, a),
          }
        : null,
  };
}

/** The exam with this code (any signed-in user who knows it may read it), or 404. */
export async function examByCode(db: TenantDb, code: string): Promise<ExamRow> {
  const exam = await db.query
    .selectFrom('online_exams as e')
    .select(EXAM_COLUMNS)
    .where('e.code', '=', code)
    .executeTakeFirst();
  if (!exam) throw new ApiError(404, 'exam_not_found', 'No exam has that code.');
  return exam;
}

/** This student's attempts at this exam, newest first. */
export function myAttempts(db: TenantDb, examId: string): Promise<AttemptRow[]> {
  return db.query
    .selectFrom('exam_attempts')
    .selectAll()
    .where('exam_id', '=', examId)
    .where('user_id', '=', db.scope.userId)
    .orderBy('attempt_no', 'desc')
    .execute();
}

/** This student's latest attempt at this exam. */
export async function myAttempt(db: TenantDb, examId: string): Promise<AttemptRow | undefined> {
  return (await myAttempts(db, examId))[0];
}

/**
 * This student's attempt object for one try at this exam. The first keeps the
 * name it had before retakes existed, so attempts started then still resolve.
 */
export function attemptObject(env: Bindings, examId: string, userId: string, attemptNo = 1) {
  const name = attemptNo === 1 ? `${examId}:${userId}` : `${examId}:${userId}:${attemptNo}`;
  return env.EXAM_ATTEMPT.get(env.EXAM_ATTEMPT.idFromName(name));
}

/** The integrity counters recorded with a graded attempt, or null before grading. */
export function integrityOf(a: AttemptRow): Integrity | null {
  if (a.fullscreen_exits === null && a.tab_switches === null && a.clipboard_events === null) {
    return null;
  }
  return {
    fullscreenExits: a.fullscreen_exits ?? 0,
    tabSwitches: a.tab_switches ?? 0,
    clipboard: a.clipboard_events ?? 0,
  };
}
