import type { TenantDb } from '@kiwiteach/db';
import type { PracticeReport, ReportNote } from '@kiwiteach/shared';
import { creatorNames } from './class-test';
import { toPracticeSummary } from './practice';

/** The parts of a student's report card beyond online tests: practice and the note for parents. */

const RECENT = 10;

/** Totals over the student's submitted practice sets at this school, and the latest sets. */
export async function practiceReport(
  db: TenantDb,
  schoolId: string,
  userId: string,
): Promise<PracticeReport> {
  const [totals, recent] = await Promise.all([
    db.query
      .selectFrom('practice_sessions')
      .select((eb) => [
        eb.fn.countAll<number>().as('sets'),
        eb.fn.sum<number>('question_count').as('questions'),
        eb.fn.sum<number>('correct_count').as('correct'),
        eb.fn.sum<number>('wrong_count').as('wrong'),
      ])
      .where('school_id', '=', schoolId)
      .where('user_id', '=', userId)
      .where('status', '=', 'submitted')
      .executeTakeFirstOrThrow(),
    db.query
      .selectFrom('practice_sessions')
      .selectAll()
      .where('school_id', '=', schoolId)
      .where('user_id', '=', userId)
      .where('status', '=', 'submitted')
      .orderBy('created_at', 'desc')
      .limit(RECENT)
      .execute(),
  ]);
  return {
    sets: Number(totals.sets ?? 0),
    questions: Number(totals.questions ?? 0),
    correct: Number(totals.correct ?? 0),
    wrong: Number(totals.wrong ?? 0),
    recent: recent.map(toPracticeSummary),
  };
}

export async function readNote(
  db: TenantDb,
  schoolId: string,
  studentId: string,
): Promise<ReportNote | null> {
  const row = await db.query
    .selectFrom('report_notes')
    .select(['body', 'updated_by', 'updated_at'])
    .where('school_id', '=', schoolId)
    .where('student_id', '=', studentId)
    .executeTakeFirst();
  if (!row) return null;
  const names = row.updated_by ? await creatorNames(db, schoolId, [row.updated_by]) : new Map();
  return {
    body: row.body,
    updatedAt: row.updated_at,
    updatedBy: (row.updated_by && names.get(row.updated_by)) ?? null,
  };
}
