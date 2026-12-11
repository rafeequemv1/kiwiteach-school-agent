import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from './bank-question';

/** Class tests: reading one with its questions, and picking questions from the bank. */

/** The school's collections and chapters, joined so the guard sees the pin. */
export function bank(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('school_question_banks as a')
    .innerJoin('chapters as c', 'c.kb_id', 'a.kb_id')
    .where('a.school_id', '=', schoolId);
}

/**
 * Up to `count` random questions from a chapter the school may use, skipping
 * questions the school reported and `exclude`, and preferring questions none of
 * the school's tests has used yet.
 */
export async function pickQuestions(
  db: TenantDb,
  schoolId: string,
  pick: { chapterId: string; count: number; difficulty?: string | null },
  exclude: readonly string[] = [],
): Promise<string[]> {
  let query = bank(db, schoolId)
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .where('c.id', '=', pick.chapterId)
    .where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('question_flags as f')
        .select('f.question_id')
        .where('f.school_id', '=', schoolId),
    );
  if (pick.difficulty) query = query.where('q.difficulty', '=', pick.difficulty);
  if (exclude.length > 0) query = query.where('q.id', 'not in', [...exclude]);
  const rows = await query
    .select((eb) => [
      'q.id',
      eb
        .exists(
          eb
            .selectFrom('class_test_questions as u')
            .select('u.question_id')
            .where('u.school_id', '=', schoolId)
            .whereRef('u.question_id', '=', 'q.id'),
        )
        .as('used'),
    ])
    .orderBy('used')
    .orderBy(sql`random()`)
    .limit(pick.count)
    .execute();
  return rows.map((r) => r.id);
}

/** One test with its questions in order, or 404. */
export async function loadTest(db: TenantDb, schoolId: string, testId: string) {
  const test = await db.query
    .selectFrom('class_tests')
    .select(['id', 'name', 'created_by', 'created_at', 'updated_at'])
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (!test) throw new ApiError(404, 'test_not_found', 'Test not found.');
  const [rows, names] = await Promise.all([
    bank(db, schoolId)
      .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
      .innerJoin('class_test_questions as t', 't.question_id', 'q.id')
      .select([...QUESTION_COLUMNS, 'c.name as chapter_name'])
      .where('t.school_id', '=', schoolId)
      .where('t.test_id', '=', testId)
      .orderBy('t.position')
      .execute(),
    creatorNames(db, schoolId, [test.created_by]),
  ]);
  return {
    id: test.id,
    name: test.name,
    questionCount: rows.length,
    createdBy: names.get(test.created_by) ?? null,
    createdAt: test.created_at,
    updatedAt: test.updated_at,
    questions: rows.map((r) => ({ ...toBankQuestion(r), chapterName: r.chapter_name })),
  };
}

/** Display names of school members, by user id. */
export async function creatorNames(db: TenantDb, schoolId: string, userIds: string[]) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map<string, string | null>();
  const rows = await db.query
    .selectFrom('memberships as m')
    .innerJoin('users as p', 'p.id', 'm.user_id')
    .select(['m.user_id', 'p.display_name'])
    .where('m.school_id', '=', schoolId)
    .where('m.user_id', 'in', ids)
    .execute();
  return new Map(rows.map((r) => [r.user_id, r.display_name]));
}
