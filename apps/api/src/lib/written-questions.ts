import type { TenantDb } from '@kiwiteach/db';
import type { WrittenTestQuestion } from '@kiwiteach/shared';
import { inChunks } from './chunks';

/** Reading a written class test's questions (migration 0091; see written-test.ts). */

/** A written test's questions in order. */
export async function writtenQuestions(
  db: TenantDb,
  schoolId: string,
  testId: string,
): Promise<WrittenTestQuestion[]> {
  const rows = await db.query
    .selectFrom('class_test_written_questions')
    .select(['id', 'section', 'question_text', 'marks', 'answer'])
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .orderBy('position')
    .execute();
  return rows.map((r) => ({
    id: r.id,
    section: r.section,
    text: r.question_text,
    marks: r.marks,
    answer: r.answer,
  }));
}

/** How many written questions each of these tests has, by test id. */
export async function writtenCounts(
  db: TenantDb,
  schoolId: string,
  testIds: readonly string[],
): Promise<Map<string, number>> {
  if (testIds.length === 0) return new Map();
  const rows = await inChunks([...testIds], (part) =>
    db.query
      .selectFrom('class_test_written_questions')
      .select((eb) => ['test_id', eb.fn.countAll<number>().as('n')])
      .where('school_id', '=', schoolId)
      .where('test_id', 'in', part)
      .groupBy('test_id')
      .execute(),
  );
  return new Map(rows.map((r) => [r.test_id, Number(r.n)]));
}
