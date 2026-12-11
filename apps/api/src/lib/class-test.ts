import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from './bank-question';
import { inChunks } from './chunks';
import { excludedFor } from './syllabus';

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
 * questions the school reported and those already in `excludeTest`, and preferring questions none of
 * the school's tests has used yet.
 */
export async function pickQuestions(
  db: TenantDb,
  schoolId: string,
  /** `classId`: also skip what that class's syllabus leaves out (the school's always applies). */
  pick: { chapterId: string; count: number; difficulty?: string | null; classId?: string | null },
  /** Skip the questions already in this test. */
  excludeTest?: string,
): Promise<string[]> {
  let query = bank(db, schoolId)
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .where('c.id', '=', pick.chapterId)
    .where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('question_flags as f')
        .select('f.question_id')
        .where('f.school_id', '=', schoolId),
    )
    .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, pick.classId))));
  if (pick.difficulty) query = query.where('q.difficulty', '=', pick.difficulty);
  // A subquery, not a list: D1 allows only 100 bound values in one statement.
  if (excludeTest) {
    query = query.where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('class_test_questions as x')
        .select('x.question_id')
        .where('x.school_id', '=', schoolId)
        .where('x.test_id', '=', excludeTest),
    );
  }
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
      .select([...QUESTION_COLUMNS, 'c.name as chapter_name', 'c.subject_name'])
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
    questions: rows.map((r) => ({
      ...toBankQuestion(r),
      chapterName: r.chapter_name,
      subjectName: r.subject_name,
    })),
  };
}

/** Display names of school members, by user id. */
export async function creatorNames(db: TenantDb, schoolId: string, userIds: string[]) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map<string, string | null>();
  const rows = await inChunks(ids, (part) =>
    db.query
      .selectFrom('memberships as m')
      .innerJoin('users as p', 'p.id', 'm.user_id')
      .select(['m.user_id', 'p.display_name'])
      .where('m.school_id', '=', schoolId)
      .where('m.user_id', 'in', part)
      .execute(),
  );
  return new Map(rows.map((r) => [r.user_id, r.display_name]));
}

/** D1 allows 100 bound values per statement; a test question row has 4. */
const ROWS_PER_INSERT = 25;

/** Inserts for a test's questions, split to stay under D1's bound-value limit. */
export function insertTestQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
  questionIds: readonly string[],
) {
  const rows = questionIds.map((questionId, position) => ({
    test_id: testId,
    school_id: schoolId,
    question_id: questionId,
    position,
  }));
  const inserts = [];
  for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('class_test_questions').values(rows.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  return inserts;
}
