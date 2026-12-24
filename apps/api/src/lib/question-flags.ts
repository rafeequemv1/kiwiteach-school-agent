import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { FlagReason } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { bank } from './class-test';

/** A person's flag on a question (Admin > Flags). Used by the route and the AI chat's report_question. */
export async function flagQuestion(
  db: TenantDb,
  userId: string,
  flag: { questionId: string; reason: FlagReason; note: string },
) {
  const now = Math.floor(Date.now() / 1000);
  try {
    await db.query
      .insertInto('question_user_flags')
      .values({
        id: crypto.randomUUID(),
        question_id: flag.questionId,
        user_id: userId,
        reason: flag.reason,
        note: flag.note,
        created_at: now,
      })
      // Flagging again replaces the earlier flag and opens it again.
      .onConflict((oc) =>
        oc.columns(['question_id', 'user_id']).doUpdateSet({
          reason: flag.reason,
          note: flag.note,
          status: 'open',
          created_at: now,
          resolved_at: null,
          resolved_by: null,
        }),
      )
      .execute();
  } catch (err) {
    // Not in the question store (a school's own question, or none at all).
    if (constraintOf(err)?.kind === 'foreign_key') {
      throw new ApiError(404, 'question_not_found', 'This question cannot be flagged here.');
    }
    throw err;
  }
}

/** A bank question this school can use, or 404. */
export async function reachableQuestion(db: TenantDb, schoolId: string, questionId: string) {
  const row = await bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .select(['q.id', 'q.stem as question_text'])
    .where('q.id', '=', questionId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
  return row;
}
