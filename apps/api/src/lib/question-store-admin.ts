import type { TenantDb } from '@kiwiteach/db';
import { contentHash, optionTexts, storeFor } from './question-store';

/**
 * Operators' overview of the question store (decision 0028): the exams with
 * their paper and question counts, and filling in missing content hashes.
 */

export async function listExams(main: TenantDb) {
  const exams = await main.query
    .selectFrom('exams')
    .select(['id', 'slug', 'name', 'conducting_body', 'kb_id'])
    .orderBy('sort_order')
    .execute();
  return Promise.all(
    exams.map(async (e) => {
      const db = storeFor(main, e.slug);
      const [papers, questions] = await Promise.all([
        db.query
          .selectFrom('exam_papers')
          .select((x) => x.fn.countAll<number>().as('n'))
          .where('exam_id', '=', e.id)
          .executeTakeFirstOrThrow(),
        db.query
          .selectFrom('question_exams')
          .select((x) => x.fn.countAll<number>().as('n'))
          .where('exam_id', '=', e.id)
          .executeTakeFirstOrThrow(),
      ]);
      return {
        id: e.id,
        slug: e.slug,
        name: e.name,
        conductingBody: e.conducting_body,
        kbId: e.kb_id,
        papers: Number(papers.n),
        questions: Number(questions.n),
      };
    }),
  );
}

/** Hashes up to `limit` questions of one exam that have none (rows copied by migration 0094). */
export async function rehashQuestions(main: TenantDb, exam: string, limit: number) {
  const db = storeFor(main, exam);
  const examRow = await db.query
    .selectFrom('exams')
    .select('id')
    .where('slug', '=', exam)
    .executeTakeFirst();
  if (!examRow) return { hashed: 0, remaining: 0 };
  const unhashed = () =>
    db.query
      .selectFrom('questions')
      .where('exam_id', '=', examRow.id)
      .where('content_hash', 'is', null);
  const rows = await unhashed()
    .select(['id', 'stem', 'options'])
    .orderBy('id')
    .limit(limit)
    .execute();
  const updates = await Promise.all(
    rows.map(async (r) =>
      db.query
        .updateTable('questions')
        .set({ content_hash: await contentHash(r.stem, optionTexts(r.options)) })
        .where('id', '=', r.id),
    ),
  );
  for (let i = 0; i < updates.length; i += 50) await db.batch(updates.slice(i, i + 50));
  const left = await unhashed()
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .executeTakeFirstOrThrow();
  return { hashed: rows.length, remaining: Number(left.n) };
}
