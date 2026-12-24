import type { TenantDb } from '@kiwiteach/db';
import { COLUMNS, legacyRow } from './pyq-public';
import { storeFor } from './question-store';

/**
 * Papers still kept private (exam_papers.status = 'draft'), for KiwiTeach
 * operators only: which there are, and a year's questions in the shape the
 * test screen reads, so a paper can be attended and checked before anyone else
 * can see it. Callers must already be inside asPlatform.
 */
export async function draftPapers(main: TenantDb) {
  return main.query
    .selectFrom('exam_papers as p')
    .innerJoin('exams as e', 'e.id', 'p.exam_id')
    .innerJoin('paper_questions as pq', 'pq.paper_id', 'p.id')
    .where('p.status', '=', 'draft')
    .select((eb) => [
      'e.slug as exam',
      'e.name as examName',
      'p.year',
      eb.fn.countAll<number>().as('questions'),
    ])
    .groupBy(['e.slug', 'e.name', 'p.year'])
    .orderBy('e.name')
    .orderBy('p.year', 'desc')
    .execute();
}

export async function draftYearRows(main: TenantDb, exam: string, year: number) {
  const rows = await storeFor(main, exam)
    .query.selectFrom('exam_papers as p')
    .innerJoin('exams as e', 'e.id', 'p.exam_id')
    .innerJoin('paper_questions as pq', 'pq.paper_id', 'p.id')
    .innerJoin('questions as q', 'q.id', 'pq.question_id')
    .where('e.slug', '=', exam)
    .where('p.status', '=', 'draft')
    .where('p.year', '=', year)
    .where('q.status', '!=', 'retired')
    .select(COLUMNS)
    .orderBy('p.exam_date')
    .orderBy('p.paper_code')
    .orderBy('pq.question_number')
    // A JEE Main year is up to a dozen shifts of 75 questions.
    .limit(1500)
    .execute();
  return rows.map((r) => legacyRow(r));
}
