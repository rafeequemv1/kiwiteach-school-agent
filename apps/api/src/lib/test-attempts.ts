import type { TenantDb } from '@kiwiteach/db';

/** The row kept for every test a signed-in person takes (Admin > Test history). */

const MARKS = { correct: 4, wrong: -1 };

export interface OpenedTest {
  kind: 'pyq' | 'mock' | 'test';
  exam: string;
  key: string;
  title: string;
  questionCount: number;
}

export async function openAttempt(db: TenantDb, userId: string, test: OpenedTest) {
  const id = crypto.randomUUID();
  await db.query
    .insertInto('test_attempts')
    .values({
      id,
      user_id: userId,
      kind: test.kind,
      exam: test.exam,
      test_key: test.key,
      title: test.title,
      question_count: test.questionCount,
    })
    .execute();
  return id;
}

/** Fills in the result once; false when the test is not theirs, already submitted, or too small for it. */
export async function finishAttempt(
  db: TenantDb,
  userId: string,
  id: string,
  result: { correct: number; wrong: number; durationSeconds: number },
) {
  const row = await db.query
    .selectFrom('test_attempts')
    .select('question_count')
    .where('user_id', '=', userId)
    .where('id', '=', id)
    .where('submitted_at', 'is', null)
    .executeTakeFirst();
  if (!row || result.correct + result.wrong > row.question_count) return false;
  await db.query
    .updateTable('test_attempts')
    .set({
      correct_count: result.correct,
      wrong_count: result.wrong,
      score: result.correct * MARKS.correct + result.wrong * MARKS.wrong,
      max_score: row.question_count * MARKS.correct,
      duration_seconds: result.durationSeconds,
      submitted_at: Math.floor(Date.now() / 1000),
    })
    .where('user_id', '=', userId)
    .where('id', '=', id)
    .where('submitted_at', 'is', null)
    .execute();
  return true;
}

/** The row for a mock scored on the server and handed in in one go (b2c_mock_test_reports). */
export function submittedMock(
  userId: string,
  test: { id: string; title: string; exam: string },
  r: {
    questions: number;
    correct: number;
    wrong: number;
    score: number;
    maxScore: number;
    durationSeconds: number;
  },
) {
  const now = Math.floor(Date.now() / 1000);
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    kind: 'mock' as const,
    exam: test.exam,
    test_key: test.id,
    title: test.title,
    question_count: Math.max(1, r.questions),
    correct_count: r.correct,
    wrong_count: r.wrong,
    score: r.score,
    max_score: r.maxScore,
    duration_seconds: r.durationSeconds,
    started_at: now - r.durationSeconds,
    submitted_at: now,
  };
}

/** The exam a mock belongs to: its collection's slug (neet, iiser). */
export async function mockExam(db: TenantDb, databaseId: string) {
  const row = await db.query
    .selectFrom('b2c_mock_databases')
    .select('slug')
    .where('id', '=', databaseId)
    .executeTakeFirst();
  return row?.slug === 'iiser' ? 'iiser-iat' : (row?.slug ?? 'other').slice(0, 40);
}
