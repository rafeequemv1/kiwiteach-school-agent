import { env } from 'cloudflare:workers';

/**
 * Past-year questions written straight into the question store (decision
 * 0028), like an import would: the exam's paper for the year (created when
 * missing) and a numbered, verified multiple-choice question in it.
 */
export async function insertPyq(q: {
  exam?: string;
  year: number;
  number: number;
  stem: string;
  section?: string;
  subject?: string;
  status?: 'draft' | 'verified';
  paperStatus?: 'draft' | 'published';
  sampleKey?: number;
  id?: string;
}): Promise<string> {
  const db = env.DB;
  const id = q.id ?? crypto.randomUUID();
  const exam = q.exam ?? 'neet';
  const options = JSON.stringify(['A', 'B', 'C', 'D'].map((label) => ({ label, text: label })));
  await db.batch([
    db
      .prepare(
        `insert or ignore into exam_papers (id, exam_id, year, status)
         select ?, id, ?, ? from exams where slug = ?`,
      )
      .bind(crypto.randomUUID(), q.year, q.paperStatus ?? 'published', exam),
    db
      .prepare(
        `insert into questions (id, exam_id, subject, stem, options, answer, source, status, sample_key)
         select ?, id, ?, ?, ?, '{"index":1}', 'pyq', ?, ? from exams where slug = ?`,
      )
      .bind(
        id,
        q.subject ?? 'physics',
        q.stem,
        options,
        q.status ?? 'verified',
        q.sampleKey ?? 0.5,
        exam,
      ),
    db
      .prepare(
        `insert into paper_questions (paper_id, question_number, section, question_id)
         select p.id, ?, ?, ? from exam_papers p join exams e on e.id = p.exam_id
         where e.slug = ? and p.year = ? and p.session = 'main' and p.paper_code = ''`,
      )
      .bind(q.number, q.section ?? 'Physics', id, exam, q.year),
    db
      .prepare(
        `insert into question_exams (question_id, exam_id) select ?, id from exams where slug = ?`,
      )
      .bind(id, exam),
  ]);
  return id;
}
