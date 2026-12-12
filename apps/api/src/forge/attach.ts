import type { TenantDb } from '@kiwiteach/db';
import type { ForgeAttachBody } from '@kiwiteach/shared';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { checkFolder, touch } from '../lib/class-test-checks';
import { requireMcqTest } from '../lib/written-test';
import { draftQuestions } from './chunk';
import { draftInserts } from './save';

/**
 * Puts a finished draft into a class test: after the test the creator just
 * made (its questions follow the test's), or as a new test of its own when no
 * bank question fitted. The draft is used up.
 */
export async function attachDraft(
  db: TenantDb,
  schoolId: string,
  userId: string,
  draftId: string,
  target: z.infer<typeof ForgeAttachBody>,
): Promise<{ testId: string; count: number }> {
  const draft = await db.query
    .selectFrom('ai_question_drafts')
    .select(['id', 'kind', 'status', 'attachment_id', 'questions'])
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('id', '=', draftId)
    .executeTakeFirst();
  if (!draft) throw new ApiError(404, 'draft_not_found', 'That draft no longer exists.');
  if (draft.status === 'generating') {
    throw new ApiError(409, 'draft_generating', 'That draft is still being written.');
  }
  const questions = draftQuestions(draft.questions);
  if (questions.length === 0) {
    throw new ApiError(409, 'draft_empty', 'That draft has no usable questions.');
  }
  const used = db.query
    .deleteFrom('ai_question_drafts')
    .where('user_id', '=', userId)
    .where('school_id', '=', schoolId)
    .where('id', '=', draftId);

  if (!('testId' in target)) {
    await checkFolder(db, schoolId, target.folderId ?? null);
    const testId = crypto.randomUUID();
    const scheduledOn = target.scheduledOn ?? null;
    const { count, statements } = await draftInserts(db, schoolId, userId, testId, {
      ...draft,
      questions,
    });
    await db.batch([
      db.query.insertInto('class_tests').values({
        id: testId,
        school_id: schoolId,
        created_by: userId,
        name: target.name,
        folder_id: target.folderId ?? null,
        status: scheduledOn ? 'scheduled' : 'ready',
        scheduled_on: scheduledOn,
      }),
      ...statements,
      used,
    ]);
    return { testId, count };
  }

  const { testId } = target;
  const test = await db.query
    .selectFrom('class_tests')
    .select(['id', 'paper_kind as paperKind'])
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (!test) throw new ApiError(404, 'test_not_found', 'Test not found.');
  requireMcqTest(test, 'adding multiple-choice questions');
  const [bankRows, ownRows] = await Promise.all([
    db.query
      .selectFrom('class_test_questions')
      .select(['question_id', 'position'])
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId)
      .execute(),
    db.query
      .selectFrom('class_test_own_questions')
      .select('position')
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId)
      .execute(),
  ]);
  const start =
    Math.max(-1, ...bankRows.map((r) => r.position), ...ownRows.map((r) => r.position)) + 1;
  const { count, statements } = await draftInserts(
    db,
    schoolId,
    userId,
    testId,
    { ...draft, questions },
    start,
    new Set(bankRows.map((r) => r.question_id)),
  );
  await db.batch([...statements, touch(db, schoolId, testId), used]);
  return { testId, count };
}
