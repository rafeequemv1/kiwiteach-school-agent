import type { TenantDb } from '@kiwiteach/db';
import type { ReplaceQuery, UpdateTestBody } from '@kiwiteach/shared';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { insertTestQuestions, loadTest } from './class-test';
import {
  checkClasses,
  checkFolder,
  checkQuestions,
  setClassRows,
  touch,
} from './class-test-checks';
import { candidates } from './class-test-pick';
import { insertOwnTestQuestions, ownIdsIn } from './own-questions';
import { forgetRemoved, recordUsage } from './question-usage';
import { requireMcqTest } from './written-test';

/**
 * Changing a class test: its fields, its questions, deleting it. Shared by the
 * class test routes and the AI chat's edit_class_test and delete_class_test.
 */

const now = () => Math.floor(Date.now() / 1000);

/** Sets a test's name, status, day, folder or classes (whichever are given). */
export async function updateClassTest(
  db: TenantDb,
  schoolId: string,
  testId: string,
  { name, status, scheduledOn, folderId, classIds }: z.infer<typeof UpdateTestBody>,
) {
  const found = await db.query
    .selectFrom('class_tests')
    .select('id')
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (!found) throw new ApiError(404, 'test_not_found', 'Test not found.');
  if (folderId !== undefined) await checkFolder(db, schoolId, folderId);
  const classes = classIds && (await checkClasses(db, schoolId, classIds));
  await db.batch([
    db.query
      .updateTable('class_tests')
      .set({
        updated_at: now(),
        ...(name !== undefined && { name }),
        ...(status !== undefined && { status }),
        ...(scheduledOn !== undefined && { scheduled_on: scheduledOn }),
        ...(folderId !== undefined && { folder_id: folderId }),
      })
      .where('school_id', '=', schoolId)
      .where('id', '=', testId),
    ...(classes ? setClassRows(db, schoolId, testId, classes) : []),
  ]);
  return loadTest(db, schoolId, testId);
}

/**
 * Swaps one question for another from the same chapter (by default of the
 * same difficulty and style), in the same place.
 */
export async function replaceTestQuestion(
  db: TenantDb,
  schoolId: string,
  testId: string,
  questionId: string,
  options: z.infer<typeof ReplaceQuery> & { fresh?: boolean | undefined } = {},
) {
  const current = await loadTest(db, schoolId, testId);
  requireMcqTest(current, 'replacing a question');
  const old = current.questions.find((q) => q.id === questionId);
  if (old && old.chapterId === '') {
    throw new ApiError(
      409,
      'own_question_fixed',
      "The school's own questions have no others to swap with. Remove it instead.",
    );
  }
  const slot = await db.query
    .selectFrom('class_test_questions')
    .select('position')
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .where('question_id', '=', questionId)
    .executeTakeFirst();
  if (!old || !slot) throw new ApiError(404, 'question_not_found', 'Question not found.');
  const difficulty = options.difficulty === 'any' ? null : (options.difficulty ?? old.difficulty);
  const kind =
    options.kind === 'any'
      ? undefined
      : (options.kind ?? (old.kind === 'other' ? undefined : old.kind));
  const [next] = await candidates(db, schoolId, {
    chapterId: old.chapterId,
    difficulty,
    kind,
    topics: options.sameTopic && old.topicTag ? [old.topicTag] : undefined,
    excludeTest: testId,
    // Used at any time counts.
    ...(options.fresh && { avoidSince: 0 }),
    limit: 1,
  });
  if (!next) {
    throw new ApiError(409, 'no_replacement', 'No other question in this chapter fits.');
  }
  await db.batch([
    db.query
      .deleteFrom('class_test_questions')
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId)
      .where('question_id', '=', questionId),
    db.query.insertInto('class_test_questions').values({
      test_id: testId,
      school_id: schoolId,
      question_id: next.id,
      position: slot.position,
    }),
    ...recordUsage(db, schoolId, 'class_test', testId, [next.id]),
    forgetRemoved(db, schoolId, testId),
    touch(db, schoolId, testId),
  ]);
  return loadTest(db, schoolId, testId);
}

/**
 * Sets the test's whole ordered list of questions. Questions already in the
 * test stay even if the bank no longer offers them to this school; new ones
 * must come from the school's bank.
 */
export async function setTestQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
  questionIds: readonly string[],
) {
  const current = await loadTest(db, schoolId, testId);
  requireMcqTest(current, 'adding or reordering bank questions');
  const kept = new Set(current.questions.map((q) => q.id));
  // The test's own questions keep their place in the order; they cannot be added from here.
  const own = await ownIdsIn(db, schoolId, testId);
  await checkQuestions(
    db,
    schoolId,
    questionIds.filter((id) => !kept.has(id)),
  );
  const placed = questionIds.map((id, position) => ({ id, position, own: own.has(id) }));
  const bankPlaced = placed.filter((p) => !p.own);
  await db.batch([
    db.query
      .deleteFrom('class_test_questions')
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId),
    db.query
      .deleteFrom('class_test_own_questions')
      .where('school_id', '=', schoolId)
      .where('test_id', '=', testId),
    ...insertTestQuestions(
      db,
      schoolId,
      testId,
      bankPlaced.map((p) => p.id),
      bankPlaced.map((p) => p.position),
    ),
    ...insertOwnTestQuestions(
      db,
      schoolId,
      testId,
      placed.filter((p) => p.own).map((p) => ({ questionId: p.id, position: p.position })),
    ),
    ...recordUsage(
      db,
      schoolId,
      'class_test',
      testId,
      bankPlaced.map((p) => p.id),
    ),
    forgetRemoved(db, schoolId, testId),
    touch(db, schoolId, testId),
  ]);
  return loadTest(db, schoolId, testId);
}

/** Deletes a class test (its online exams keep their own copy of the paper). */
export async function deleteClassTest(db: TenantDb, schoolId: string, testId: string) {
  const done = await db.query
    .deleteFrom('class_tests')
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (Number(done.numDeletedRows) === 0) {
    throw new ApiError(404, 'test_not_found', 'Test not found.');
  }
}
