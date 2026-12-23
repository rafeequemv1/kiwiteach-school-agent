import type { TenantDb } from '@kiwiteach/db';
import type {
  ChangedTopic,
  ExamSyllabus,
  ExamSyllabusDetail,
  ExamSyllabusTopic,
  OutOfSyllabusQuestion,
  SyllabusSubject,
} from '@kiwiteach/shared';
import { sql } from 'kysely';
import { ApiError } from '../errors';

/**
 * The exams' syllabuses by year (Admin > Syllabus). An exam's questions are its
 * question_exams rows that are not retired. Every count is one grouped query
 * over the exam, never one per topic.
 */

const STEM_LENGTH = 200;

/** One syllabus (or all), newest year first, with its exam's question counts. */
async function syllabuses(db: TenantDb, id?: string): Promise<ExamSyllabus[]> {
  let query = db.query
    .selectFrom('exam_syllabuses as s')
    .innerJoin('exams as e', 'e.id', 's.exam_id')
    .select((eb) => [
      's.id',
      's.exam_id',
      's.year',
      's.title',
      's.source',
      's.source_url',
      's.note',
      's.checked_on',
      's.is_current',
      'e.name as exam_name',
      eb
        .selectFrom('syllabus_year_topics as y')
        .whereRef('y.syllabus_id', '=', 's.id')
        .select((c) => c.fn.countAll<number>().as('n'))
        .as('topics'),
    ])
    .orderBy('e.sort_order')
    .orderBy('e.name')
    .orderBy('s.year', 'desc');
  if (id !== undefined) query = query.where('s.id', '=', id);
  const rows = await query.execute();
  if (rows.length === 0) return [];
  const examIds = [...new Set(rows.map((r) => r.exam_id))];

  const [all, mapped] = await Promise.all([
    db.query
      .selectFrom('question_exams as qe')
      .where('qe.exam_id', 'in', examIds)
      .where('qe.status', '!=', 'retired')
      .select((eb) => ['qe.exam_id', eb.fn.countAll<number>().as('n')])
      .groupBy('qe.exam_id')
      .execute(),
    // Mapped questions first, then the exam's live ones: joined flat, SQLite may walk
    // every topic against every question of the exam.
    db.query
      .selectFrom('question_exams as qe')
      .innerJoin(
        (eb) =>
          eb
            .selectFrom('syllabus_topics as t')
            .innerJoin('question_topics as qt', 'qt.topic_id', 't.id')
            .where('t.exam_id', 'in', examIds)
            .select(['t.exam_id', 'qt.question_id'])
            .groupBy(['t.exam_id', 'qt.question_id'])
            .as('m'),
        (j) =>
          j.onRef('m.question_id', '=', 'qe.question_id').onRef('m.exam_id', '=', 'qe.exam_id'),
      )
      .where('qe.exam_id', 'in', examIds)
      .where('qe.status', '!=', 'retired')
      .select((eb) => ['qe.exam_id', eb.fn.countAll<number>().as('n')])
      .groupBy('qe.exam_id')
      .execute(),
  ]);
  const of = (list: { exam_id: string; n: number }[], examId: string) =>
    Number(list.find((r) => r.exam_id === examId)?.n ?? 0);
  return rows.map((r) => ({
    id: r.id,
    examId: r.exam_id,
    examName: r.exam_name,
    year: r.year,
    title: r.title,
    isCurrent: r.is_current === 1,
    source: r.source,
    sourceUrl: r.source_url,
    note: r.note,
    checkedOn: r.checked_on,
    topics: Number(r.topics ?? 0),
    mapped: of(mapped, r.exam_id),
    unmapped: of(all, r.exam_id) - of(mapped, r.exam_id),
  }));
}

export const listSyllabuses = (db: TenantDb) => syllabuses(db);

async function syllabusOr404(db: TenantDb, id: string): Promise<ExamSyllabus> {
  const [syllabus] = await syllabuses(db, id);
  if (!syllabus) throw new ApiError(404, 'syllabus_not_found', 'Syllabus not found.');
  return syllabus;
}

/** The exam's live questions that have topics, none of which this year contains. */
function outside(db: TenantDb, syllabus: { id: string; exam_id: string }) {
  return db.query
    .selectFrom('question_exams as qe')
    .innerJoin(
      (eb) =>
        eb
          .selectFrom('syllabus_topics as t')
          .innerJoin('question_topics as qt', 'qt.topic_id', 't.id')
          .leftJoin('syllabus_year_topics as y', (j) =>
            j.onRef('y.topic_id', '=', 't.id').on('y.syllabus_id', '=', syllabus.id),
          )
          .where('t.exam_id', '=', syllabus.exam_id)
          .select('qt.question_id')
          .groupBy('qt.question_id')
          .having((h) => h.fn.count('y.topic_id'), '=', 0)
          .as('o'),
      (j) => j.onRef('o.question_id', '=', 'qe.question_id'),
    )
    .where('qe.exam_id', '=', syllabus.exam_id)
    .where('qe.status', '!=', 'retired');
}

async function countOutside(db: TenantDb, syllabus: { id: string; exam_id: string }) {
  const row = await outside(db, syllabus)
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

/** One year's topics with their question counts, and what changed since the year before. */
export async function syllabusDetail(db: TenantDb, id: string): Promise<ExamSyllabusDetail> {
  const syllabus = await syllabusOr404(db, id);
  const previous = await db.query
    .selectFrom('exam_syllabuses as s')
    .where('s.exam_id', '=', syllabus.examId)
    .where('s.year', '<', syllabus.year)
    .orderBy('s.year', 'desc')
    .select(['s.id', 's.year'])
    .limit(1)
    .executeTakeFirst();

  const [topics, counts, outOfSyllabus] = await Promise.all([
    // This year's topics and the year before's, each marked with where it is.
    db.query
      .selectFrom('syllabus_topics as t')
      .leftJoin('syllabus_year_topics as cur', (j) =>
        j.onRef('cur.topic_id', '=', 't.id').on('cur.syllabus_id', '=', id),
      )
      .leftJoin('syllabus_year_topics as prev', (j) =>
        j.onRef('prev.topic_id', '=', 't.id').on('prev.syllabus_id', '=', previous?.id ?? ''),
      )
      .leftJoin('chapters as c', 'c.id', 't.chapter_id')
      .where('t.exam_id', '=', syllabus.examId)
      .where((eb) =>
        eb.or([eb('cur.topic_id', 'is not', null), eb('prev.topic_id', 'is not', null)]),
      )
      .select([
        't.id',
        't.code',
        't.subject',
        't.unit',
        't.title',
        't.detail',
        't.origin',
        'c.name as chapter_name',
        'cur.topic_id as in_this',
        'prev.topic_id as in_previous',
      ])
      .orderBy(sql`coalesce(cur.position, prev.position)`)
      .orderBy('t.position')
      .orderBy('t.code')
      .execute(),
    db.query
      .selectFrom('syllabus_topics as t')
      .innerJoin('question_topics as qt', 'qt.topic_id', 't.id')
      .innerJoin('question_exams as qe', (j) =>
        j.onRef('qe.question_id', '=', 'qt.question_id').onRef('qe.exam_id', '=', 't.exam_id'),
      )
      .innerJoin('questions as q', 'q.id', 'qt.question_id')
      .where('t.exam_id', '=', syllabus.examId)
      .where('qe.status', '!=', 'retired')
      .select((eb) => [
        't.id',
        eb.fn.countAll<number>().as('total'),
        eb.fn.sum<number>(eb.case().when('q.source', '=', 'pyq').then(1).else(0).end()).as('pyq'),
      ])
      .groupBy('t.id')
      .execute(),
    countOutside(db, { id, exam_id: syllabus.examId }),
  ]);

  const countOf = new Map(counts.map((r) => [r.id, r]));
  const total = (topicId: string) => Number(countOf.get(topicId)?.total ?? 0);
  const changed = (list: typeof topics): ChangedTopic[] =>
    list.map((t) => ({
      id: t.id,
      code: t.code,
      subject: t.subject,
      unit: t.unit,
      title: t.title,
      questions: total(t.id),
    }));

  const subjects = new Map<string, Map<string, ExamSyllabusTopic[]>>();
  for (const t of topics) {
    if (!t.in_this) continue;
    const units = subjects.get(t.subject) ?? new Map<string, ExamSyllabusTopic[]>();
    subjects.set(t.subject, units);
    const unit = units.get(t.unit) ?? [];
    units.set(t.unit, unit);
    unit.push({
      id: t.id,
      code: t.code,
      title: t.title,
      detail: t.detail,
      chapterName: t.chapter_name,
      origin: t.origin,
      questions: total(t.id),
      pyq: Number(countOf.get(t.id)?.pyq ?? 0),
    });
  }
  return {
    syllabus,
    subjects: [...subjects].map(
      ([name, units]): SyllabusSubject => ({
        name,
        units: [...units].map(([unit, list]) => ({ name: unit, topics: list })),
      }),
    ),
    changes: previous
      ? {
          sinceYear: previous.year,
          added: changed(topics.filter((t) => t.in_this && !t.in_previous)),
          dropped: changed(topics.filter((t) => !t.in_this)),
        }
      : null,
    outOfSyllabus,
  };
}

/** A page of the questions that this year's syllabus no longer covers. */
export async function outOfSyllabusPage(
  db: TenantDb,
  id: string,
  { page, pageSize }: { page: number; pageSize: number },
) {
  const syllabus = await db.query
    .selectFrom('exam_syllabuses as s')
    .select(['s.id', 's.exam_id'])
    .where('s.id', '=', id)
    .executeTakeFirst();
  if (!syllabus) throw new ApiError(404, 'syllabus_not_found', 'Syllabus not found.');
  const [rows, total] = await Promise.all([
    outside(db, syllabus)
      .innerJoin('questions as q', 'q.id', 'qe.question_id')
      .leftJoin('chapters as c', 'c.id', 'q.chapter_id')
      .select([
        'q.id',
        'q.subject',
        'c.name as chapter_name',
        sql<string>`substr(q.stem, 1, ${sql.lit(STEM_LENGTH)})`.as('stem'),
      ])
      .orderBy('q.subject')
      .orderBy('c.name')
      .orderBy('q.id')
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .execute(),
    countOutside(db, syllabus),
  ]);
  const topics = rows.length
    ? await db.query
        .selectFrom('question_topics as qt')
        .innerJoin('syllabus_topics as t', 't.id', 'qt.topic_id')
        .where('t.exam_id', '=', syllabus.exam_id)
        .where(
          'qt.question_id',
          'in',
          rows.map((r) => r.id),
        )
        .select(['qt.question_id', 't.title'])
        .orderBy('qt.is_main', 'desc')
        .orderBy('t.position')
        .orderBy('t.code')
        .execute()
    : [];
  return {
    rows: rows.map(
      (r): OutOfSyllabusQuestion => ({
        id: r.id,
        stem: r.stem,
        subject: r.subject,
        chapterName: r.chapter_name,
        topics: topics.filter((t) => t.question_id === r.id).map((t) => t.title),
      }),
    ),
    total,
    page,
    pageSize,
  };
}
