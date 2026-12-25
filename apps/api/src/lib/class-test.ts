import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from './bank-question';
import { currentSyllabusSql, LIVE_STATUS, toStoreDifficulty } from './bank-store';
import { inChunks } from './chunks';
import { ownTestQuestions } from './own-questions';
import { usesOf } from './question-usage';
import { oneOptionSql } from './question-view';
import { excludedFor } from './syllabus';
import { writtenQuestions } from './written-questions';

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
  pick: {
    chapterId: string;
    count: number;
    difficulty?: string | null;
    classId?: string | null;
    /** Only questions with one right option. */
    oneOption?: boolean;
    /** Only questions the school has never used. */
    fresh?: boolean;
  },
  /** Skip the questions already in this test. */
  excludeTest?: string,
): Promise<string[]> {
  let query = bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .where('c.id', '=', pick.chapterId)
    // Only finished questions are picked; tests that already have a retired one keep it.
    .where('q.status', '=', LIVE_STATUS)
    .where(currentSyllabusSql)
    .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, pick.classId))));
  if (pick.fresh) query = query.where((eb) => eb.not(eb.exists(usesOf(db, schoolId))));
  if (pick.oneOption) query = query.where(oneOptionSql);
  if (pick.difficulty) query = query.where('q.difficulty', '=', toStoreDifficulty(pick.difficulty));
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
            .selectFrom('question_usage as u')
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
    .select(TEST_COLUMNS)
    .where('school_id', '=', schoolId)
    .where('id', '=', testId)
    .executeTakeFirst();
  if (!test) throw new ApiError(404, 'test_not_found', 'Test not found.');
  const [rows, own, names, classes, written] = await Promise.all([
    bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .innerJoin('class_test_questions as t', 't.question_id', 'q.id')
      .select([...QUESTION_COLUMNS, 'c.name as chapter_name', 'c.subject_name', 't.position'])
      .where('t.school_id', '=', schoolId)
      .where('t.test_id', '=', testId)
      .orderBy('t.position')
      .execute(),
    ownTestQuestions(db, schoolId, testId),
    creatorNames(db, schoolId, [test.created_by]),
    testClasses(db, schoolId, [testId]),
    test.paper_kind === 'written' ? writtenQuestions(db, schoolId, testId) : [],
  ]);
  // Bank and own questions share one order (lib/own-questions.ts).
  const questions = [
    ...rows.map((r) => ({
      position: r.position,
      question: {
        ...toBankQuestion(r),
        chapterName: r.chapter_name,
        subjectName: r.subject_name,
      },
    })),
    ...own,
  ]
    .sort((a, b) => a.position - b.position)
    .map((q) => q.question);
  // A written paper has only its own written questions (written-test.ts).
  const count = test.paper_kind === 'written' ? written.length : questions.length;
  return {
    ...testSummary(test, count, names, classes),
    questions,
    written,
    subject: test.subject,
  };
}

export const TEST_COLUMNS = [
  'id',
  'name',
  'created_by',
  'created_at',
  'updated_at',
  'folder_id',
  'status',
  'scheduled_on',
  'paper_kind',
  'subject',
] as const;

interface TestRow {
  id: string;
  name: string;
  created_by: string;
  created_at: number;
  updated_at: number;
  folder_id: string | null;
  status: 'draft' | 'ready' | 'scheduled' | 'done';
  scheduled_on: string | null;
  paper_kind: 'mcq' | 'written';
  subject: string | null;
}

/** A class_tests row as the contract's ClassTestSummary. */
export function testSummary(
  t: TestRow,
  questionCount: number,
  names: Map<string, string | null>,
  classes: Map<string, string[]>,
) {
  return {
    id: t.id,
    name: t.name,
    paperKind: t.paper_kind,
    questionCount,
    createdBy: names.get(t.created_by) ?? null,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    folderId: t.folder_id,
    status: t.status,
    scheduledOn: t.scheduled_on,
    classIds: classes.get(t.id) ?? [],
  };
}

/** The classes each of these tests is set for, by test id. */
export async function testClasses(db: TenantDb, schoolId: string, testIds: string[]) {
  const rows =
    testIds.length === 0
      ? []
      : await inChunks(testIds, (part) =>
          db.query
            .selectFrom('class_test_classes')
            .select(['test_id', 'class_id'])
            .where('school_id', '=', schoolId)
            .where('test_id', 'in', part)
            .execute(),
        );
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.test_id, [...(map.get(r.test_id) ?? []), r.class_id]);
  return map;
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
  /** Each question's place in the test; by default its index (with own questions, see own-questions.ts). */
  positions?: readonly number[],
) {
  const rows = questionIds.map((questionId, i) => ({
    test_id: testId,
    school_id: schoolId,
    question_id: questionId,
    position: positions?.[i] ?? i,
  }));
  const inserts = [];
  for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('class_test_questions').values(rows.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  return inserts;
}
