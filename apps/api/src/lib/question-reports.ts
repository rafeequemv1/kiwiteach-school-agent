import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { FlagReason } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { bank } from './class-test';

/**
 * A teacher reports a bank question (wrong answer, out of syllabus...): the
 * school's tests then skip it and operators see the report. Shared by the
 * question reports route and the AI chat's report_question tool.
 */

/** A bank question this school can use, or 404. */
export async function reachableQuestion(db: TenantDb, schoolId: string, questionId: string) {
  const row = await bank(db, schoolId)
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .select(['q.id', 'q.question_text'])
    .where('q.id', '=', questionId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
  return row;
}

export async function reportQuestion(
  db: TenantDb,
  schoolId: string,
  userId: string,
  questionId: string,
  reason: FlagReason,
) {
  await reachableQuestion(db, schoolId, questionId);
  try {
    await db.query
      .insertInto('question_flags')
      .values({ school_id: schoolId, question_id: questionId, reason, flagged_by: userId })
      .execute();
  } catch (err) {
    // Reported already by someone in this school: nothing more to do.
    if (constraintOf(err)?.kind !== 'unique') throw err;
  }
}
