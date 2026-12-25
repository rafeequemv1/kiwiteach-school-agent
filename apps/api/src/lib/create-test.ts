import type { TenantDb } from '@kiwiteach/db';
import { ApiError } from '../errors';
import { bank, insertTestQuestions, loadTest, pickQuestions } from './class-test';
import { recordUsage } from './question-usage';

/** One part of a new test: questions from a chapter, optionally of one difficulty. */
export interface TestPick {
  chapterId: string;
  count: number;
  difficulty?: string | null | undefined;
}

/**
 * Makes a class test from the school's question bank: the class test builder
 * and the AI chat's create_class_test tool both use it. A chapter may appear
 * in several picks only with different difficulties, so no question is
 * picked twice.
 */
export async function createClassTest(
  db: TenantDb,
  schoolId: string,
  userId: string,
  { name, picks, fresh }: { name: string; picks: readonly TestPick[]; fresh?: boolean },
) {
  const chapterIds = [...new Set(picks.map((p) => p.chapterId))];
  const chapters = await bank(db, schoolId)
    .select(['c.id', 'c.name'])
    .where('c.id', 'in', chapterIds)
    .execute();
  const names = new Map(chapters.map((ch) => [ch.id, ch.name]));
  if (names.size !== chapterIds.length) {
    throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
  }
  const picked: string[] = [];
  const shortfalls: { chapterName: string; wanted: number; found: number }[] = [];
  for (const pick of picks) {
    const ids = await pickQuestions(db, schoolId, { ...pick, ...(fresh && { fresh }) });
    if (ids.length < pick.count) {
      shortfalls.push({
        chapterName: names.get(pick.chapterId) ?? '',
        wanted: pick.count,
        found: ids.length,
      });
    }
    picked.push(...ids);
  }
  return { test: await saveBankTest(db, schoolId, userId, name, picked), shortfalls };
}

/** Saves a new class test with these bank questions, in this order. */
export async function saveBankTest(
  db: TenantDb,
  schoolId: string,
  userId: string,
  name: string,
  picked: readonly string[],
) {
  if (picked.length === 0) {
    throw new ApiError(409, 'no_questions', 'No questions match those choices.');
  }
  const testId = crypto.randomUUID();
  await db.batch([
    db.query.insertInto('class_tests').values({
      id: testId,
      school_id: schoolId,
      created_by: userId,
      name,
    }),
    ...insertTestQuestions(db, schoolId, testId, [...new Set(picked)]),
    ...recordUsage(db, schoolId, 'class_test', testId, [...picked]),
  ]);
  return loadTest(db, schoolId, testId);
}
