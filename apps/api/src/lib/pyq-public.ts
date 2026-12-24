import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';
import { inChunks } from './chunks';
import { paperExtras } from './pyq-extras';
import {
  answerIndex,
  answerLetter,
  imageKeys,
  imageUrl,
  optionImageUrls,
  optionTexts,
  storeFor,
} from './question-store';

/**
 * Past-year questions for the public site and signed-in practice, read from
 * the question store (decision 0028) and sent in the row shape the site
 * already reads (the old pyq_questions_neet columns). Students see only
 * verified questions of published papers.
 */

export const DEFAULT_EXAM = 'neet';

export const COLUMNS = [
  'q.id',
  'q.stem',
  'q.options',
  'q.answer',
  'q.explanation',
  'q.question_type',
  'q.difficulty',
  'q.subject',
  'q.topic',
  'q.images',
  'q.match_columns',
  'q.meta',
  'pq.section',
  'pq.question_number',
  'p.year',
  'p.session',
  'p.paper_code',
  'p.exam_date',
  'p.source_note',
] as const;

/** Published papers' verified questions of one exam. */
function published(main: TenantDb, exam: string) {
  return storeFor(main, exam)
    .query.selectFrom('exam_papers as p')
    .innerJoin('exams as e', 'e.id', 'p.exam_id')
    .innerJoin('paper_questions as pq', 'pq.paper_id', 'p.id')
    .innerJoin('questions as q', 'q.id', 'pq.question_id')
    .where('e.slug', '=', exam)
    .where('p.status', '=', 'published')
    .where('q.status', '=', 'verified');
}

type Row = {
  id: string;
  stem: string;
  options: string;
  answer: string | null;
  explanation: string | null;
  question_type: string;
  difficulty: string | null;
  subject: string;
  topic: string | null;
  images: string;
  match_columns: string | null;
  meta: string;
  section: string | null;
  question_number: number;
  year: number;
  session: string;
  paper_code: string;
  exam_date: string | null;
  source_note: string | null;
};

/** The old row shape (choice_a..d, correct_answer, metadata) the site's PYQ pages read. */
export function legacyRow(r: Row, tags: readonly string[] = []) {
  const options = optionTexts(r.options);
  const index = answerIndex(r.answer);
  const images = imageKeys(r.images);
  return {
    id: r.id,
    question_text: r.stem,
    options,
    option_image_urls: optionImageUrls(r.options),
    choice_a: options[0] ?? null,
    choice_b: options[1] ?? null,
    choice_c: options[2] ?? null,
    choice_d: options[3] ?? null,
    correct_answer: answerLetter(index),
    correct_index: index,
    ...matchColumns(r.match_columns),
    ...paperExtras(r),
    explanation: r.explanation,
    question_type: r.question_type === 'assertion_reason' ? 'reasoning' : 'mcq',
    question_format: images.length > 0 ? 'figure' : 'text',
    difficulty: r.difficulty,
    subject_name: r.section ?? r.subject,
    chapter_name: null,
    topic_tag: r.topic,
    tags,
    year: r.year,
    paper_code: r.paper_code || null,
    image_url: images[0] ? imageUrl(images[0]) : null,
    stem_image_urls:
      images.length > 1
        ? Object.fromEntries(images.map((key, i) => [String(i), imageUrl(key)]))
        : null,
    source_figure_url: sourceFigure(r.meta),
    metadata: {
      source_question_number: r.question_number,
      ...(r.session === 'main' ? {} : { paper_part: r.session }),
      // A year can hold more than one paper (a cancelled exam and its re-exam):
      // the site tells them apart by code, date and note.
      ...(r.exam_date ? { exam_date: r.exam_date } : {}),
      ...(r.source_note ? { paper_note: r.source_note } : {}),
      // A question from a chapter that left the syllabus (removed_2024 / outside_ncert).
      ...syllabusChange(r.meta),
    },
  };
}

/** The two lists of a matching question; both null when it has none. */
function matchColumns(json: string | null): {
  column_a: string[] | null;
  column_b: string[] | null;
} {
  try {
    const m = JSON.parse(json ?? 'null') as { a?: unknown; b?: unknown } | null;
    if (Array.isArray(m?.a) && Array.isArray(m?.b)) {
      return { column_a: m.a.map(String), column_b: m.b.map(String) };
    }
  } catch {
    // Unreadable lists are shown as none.
  }
  return { column_a: null, column_b: null };
}

export async function yearCounts(db: TenantDb, exam: string, min: number, max: number) {
  return published(db, exam)
    .select((eb) => ['p.year', eb.fn.countAll<number>().as('question_count')])
    .where('p.year', '>=', min)
    .where('p.year', '<=', max)
    .groupBy('p.year')
    .orderBy('p.year')
    .execute();
}

export async function filterOptions(db: TenantDb, exam: string) {
  const rows = await published(db, exam)
    .select(['p.year', 'pq.section', 'q.subject'])
    .distinct()
    .execute();
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);
  const subjects = [...new Set(rows.map((r) => (r.section ?? r.subject).trim()).filter(Boolean))];
  return { years, subjects: subjects.sort() };
}

/** A whole year, in paper order; when a year has more than one paper, the latest exam first. */
export async function yearQuestions(db: TenantDb, exam: string, year: number, limit: number) {
  const rows = await published(db, exam)
    .select(COLUMNS)
    .where('p.year', '=', year)
    .orderBy('p.exam_date', 'desc')
    .orderBy('p.paper_code')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(limit)
    .execute();
  return withTags(db, exam, rows);
}

/**
 * A year's questions as stored, for the subject pages (lib/pyq-subject-page.ts).
 * The chapter name comes from the question's meta (meta.chapter), copied there
 * because visitors may not read the licensed chapters table.
 */
export async function yearRows(db: TenantDb, exam: string, year: number) {
  return published(db, exam)
    .select(COLUMNS)
    .where('p.year', '=', year)
    .orderBy('p.exam_date', 'desc')
    .orderBy('p.paper_code')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(500)
    .execute();
}

/**
 * One chapter's questions across every paper, newest first, for the chapter
 * pages (lib/pyq-chapter-page.ts). The chapter is read from the question's
 * meta (chapter_subject, chapter_slug), copied there from the licensed
 * chapters table, which visitors may not read.
 */
export async function chapterRows(db: TenantDb, exam: string, subject: string, slug: string) {
  return published(db, exam)
    .select(COLUMNS)
    .where(sql<string>`json_extract(q.meta, '$.chapter_subject')`, '=', subject)
    .where(sql<string>`json_extract(q.meta, '$.chapter_slug')`, '=', slug)
    .orderBy('p.year', 'desc')
    .orderBy('p.exam_date', 'desc')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(500)
    .execute();
}

/** Every chapter with its questions per year, for the subject hubs and the chapter pages' links. */
export async function chapterIndex(db: TenantDb, exam: string) {
  return (
    published(db, exam)
      .select((eb) => [
        sql<string>`json_extract(q.meta, '$.chapter_subject')`.as('subject'),
        sql<string>`json_extract(q.meta, '$.chapter_slug')`.as('slug'),
        sql<string>`json_extract(q.meta, '$.chapter')`.as('name'),
        sql<number>`json_extract(q.meta, '$.chapter_class')`.as('class'),
        sql<number>`json_extract(q.meta, '$.chapter_number')`.as('number'),
        'p.year',
        'p.session',
        eb.fn.countAll<number>().as('questions'),
      ])
      .where(sql<string>`json_extract(q.meta, '$.chapter_slug')`, 'is not', null)
      // Group by the meta values themselves: in SQLite a bare name such as subject or name
      // means a table's column (q.subject, e.name) before a select alias, which merged chapters.
      .groupBy([
        sql`json_extract(q.meta, '$.chapter_subject')`,
        sql`json_extract(q.meta, '$.chapter_slug')`,
        'p.year',
        'p.session',
      ])
      .execute()
  );
}

/** Questions in each published paper (year and session), for the exam-pattern page. */
export async function paperCounts(db: TenantDb, exam: string) {
  return published(db, exam)
    .select((eb) => ['p.year', 'p.session', eb.fn.countAll<number>().as('questions')])
    .groupBy(['p.year', 'p.session'])
    .execute();
}

/** Questions per subject (paper section) in each published paper, for the IISER pattern page. */
export async function subjectCounts(db: TenantDb, exam: string) {
  return published(db, exam)
    .select((eb) => [
      'p.year',
      sql<string>`coalesce(pq.section, q.subject)`.as('sec'),
      eb.fn.countAll<number>().as('questions'),
    ])
    .groupBy(['p.year', sql`coalesce(pq.section, q.subject)`])
    .execute();
}

/**
 * Questions per chapter name (meta.chapter), subject and year, for the IISER
 * syllabus page: IAT questions carry a chapter name but no chapter slug yet.
 * Grouped by the expressions, not the aliases (see chapterIndex).
 */
export async function chapterNameCounts(db: TenantDb, exam: string) {
  return published(db, exam)
    .select((eb) => [
      sql<string>`coalesce(pq.section, q.subject)`.as('sec'),
      sql<string | null>`json_extract(q.meta, '$.chapter')`.as('chapter'),
      'p.year',
      eb.fn.countAll<number>().as('questions'),
    ])
    .groupBy([
      sql`coalesce(pq.section, q.subject)`,
      sql`json_extract(q.meta, '$.chapter')`,
      'p.year',
    ])
    .execute();
}

/**
 * Questions from chapters the syllabus no longer has (meta.old_chapter with
 * old_chapter_removed), per chapter and year, for the weightage page.
 */
export async function removedChapterIndex(db: TenantDb, exam: string) {
  return published(db, exam)
    .select((eb) => [
      sql<string>`json_extract(q.meta, '$.old_chapter')`.as('name'),
      'q.subject',
      'p.year',
      eb.fn.countAll<number>().as('questions'),
    ])
    .where(sql<number>`json_extract(q.meta, '$.old_chapter_removed')`, '=', 1)
    .groupBy([sql`json_extract(q.meta, '$.old_chapter')`, 'q.subject', 'p.year'])
    .execute();
}

/**
 * A random practice set: start at a random point of the stored random key and
 * wrap around, so each call gets a different spread of questions.
 */
export async function practiceQuestions(
  db: TenantDb,
  exam: string,
  filter: { year: number | null; subject: string | null },
  limit: number,
) {
  const start = Math.random();
  const base = () => {
    let q = published(db, exam).select(COLUMNS);
    if (filter.year !== null) q = q.where('p.year', '=', filter.year);
    if (filter.subject !== null) {
      const subject = filter.subject;
      q = q.where((eb) => eb.or([eb('pq.section', '=', subject), eb('q.subject', '=', subject)]));
    }
    return q;
  };
  const first = await base()
    .where('q.sample_key', '>=', start)
    .orderBy('q.sample_key')
    .limit(limit)
    .execute();
  const rest =
    first.length >= limit
      ? []
      : await base()
          .where('q.sample_key', '<', start)
          .orderBy('q.sample_key')
          .limit(limit - first.length)
          .execute();
  return withTags(db, exam, [...first, ...rest]);
}

/** `{ syllabus_change }` when the question's chapter is no longer in the syllabus, else nothing. */
function syllabusChange(meta: string): { syllabus_change?: string } {
  try {
    const value = (JSON.parse(meta) as { syllabus_change?: unknown }).syllabus_change;
    return typeof value === 'string' && value ? { syllabus_change: value } : {};
  } catch {
    return {};
  }
}

/** The old row's source figure (kept in meta by migration 0094), as an address. */
function sourceFigure(meta: string): string | null {
  try {
    const url = (JSON.parse(meta) as { source_figure_url?: unknown }).source_figure_url;
    return typeof url === 'string' && url ? imageUrl(url.replace(/^\/files\//, '')) : null;
  } catch {
    return null;
  }
}

/** The rows in the old shape, with their tags. */
async function withTags(main: TenantDb, exam: string, rows: Row[]) {
  const tags = new Map<string, string[]>();
  const found = await inChunks(
    rows.map((r) => r.id),
    (part) =>
      storeFor(main, exam)
        .query.selectFrom('question_tags')
        .select(['question_id', 'tag'])
        .where('question_id', 'in', part)
        .execute(),
  );
  for (const t of found) tags.set(t.question_id, [...(tags.get(t.question_id) ?? []), t.tag]);
  return rows.map((r) => legacyRow(r, tags.get(r.id) ?? []));
}

/**
 * Questions by id from one exam's published papers, in the order given, in the
 * past-paper row shape. For the NEET full mocks (lib/neet-mocks.ts), which are
 * sets of past-paper questions: each row says which paper it came from, and its
 * subject is the chapter's (Physics, Chemistry, Botany, Zoology).
 */
export async function questionsById(db: TenantDb, exam: string, ids: readonly string[]) {
  const rows = await inChunks(ids, (part) =>
    published(db, exam).select(COLUMNS).where('q.id', 'in', part).execute(),
  );
  const byId = new Map<string, Row>(rows.map((r) => [r.id, r]));
  const ordered: Row[] = [];
  for (const id of ids) {
    const r = byId.get(id);
    if (r) ordered.push(r);
  }
  const out = await withTags(db, exam, ordered);
  return out.map((row, i) => {
    const r = ordered[i] as Row;
    let meta: { chapter?: string; chapter_subject?: string } = {};
    try {
      meta = JSON.parse(r.meta || '{}');
    } catch {
      // Unreadable meta: keep the paper's own section.
    }
    return {
      ...row,
      // A stem may start with its number in the original paper ("175. An electron..."),
      // which reads wrongly as question 1 of a mock.
      question_text: row.question_text.replace(/^\s*(?:Q\.?\s*)?\d{1,3}[.)]\s+/, ''),
      subject_name: meta.chapter_subject ?? row.subject_name,
      chapter_name: meta.chapter ?? null,
      // Nor is the paper's question number shown: the site would print it before the stem.
      metadata: { ...row.metadata, source_question_number: null, source_paper: `NEET ${r.year}` },
    };
  });
}

/**
 * Questions for the one-question pages (lib/neet-question-pages.ts): the
 * past-paper columns plus the NCERT line, time to solve and difficulty.
 */
export async function questionPageRows(db: TenantDb, exam: string, ids: readonly string[]) {
  return inChunks(ids, (part) =>
    published(db, exam)
      .select([...COLUMNS, 'q.ncert_source', 'q.time_to_solve'])
      .where('q.id', 'in', part)
      .execute(),
  );
}

/**
 * Every question of the given years' papers, for the year analysis pages
 * (lib/pyq-analysis-page.ts): the past-paper columns plus the NCERT line and
 * the time to solve.
 */
export async function analysisRows(db: TenantDb, exam: string, years: readonly number[]) {
  return published(db, exam)
    .select([...COLUMNS, 'q.ncert_source', 'q.time_to_solve'])
    .where('p.year', 'in', [...years])
    .orderBy('p.year')
    .orderBy('p.exam_date')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(1000)
    .execute();
}

/**
 * Figure questions of some subjects (Botany, Zoology), newest first, for
 * /neet/biology-diagram-questions. Only questions of the current syllabus.
 */
export async function figureRows(db: TenantDb, exam: string, subjects: readonly string[]) {
  return published(db, exam)
    .select(COLUMNS)
    .where(sql<string>`json_extract(q.meta, '$.chapter_subject')`, 'in', subjects)
    .where('q.images', 'is not', null)
    .where('q.images', 'not in', ['[]', ''])
    .orderBy('p.year', 'desc')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(300)
    .execute();
}

/**
 * Questions outside today's syllabus (meta.syllabus_change: removed_2024 or
 * outside_ncert), newest first, for /neet/deleted-syllabus.
 */
export async function syllabusChangeRows(db: TenantDb, exam: string) {
  return published(db, exam)
    .select(COLUMNS)
    .where(sql<string>`json_extract(q.meta, '$.syllabus_change')`, 'is not', null)
    .orderBy('p.year', 'desc')
    .orderBy('p.session')
    .orderBy('pq.question_number')
    .limit(600)
    .execute();
}
