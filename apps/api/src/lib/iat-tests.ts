/**
 * The IAT mock test series: full mocks, subject tests and chapter tests made of
 * KiwiTeach's own verified questions in the style of the IAT papers. The question
 * ids are fixed in iat-tests.json, made by scripts/iat-tests-pick.cjs; no question
 * is in two tests, and none is from a past paper.
 */
import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';
import { inChunks } from './chunks';
import data from './iat-tests.json';
import { legacyRow } from './pyq-public';
import { storeFor } from './question-store';

export const IAT_EXAM = 'iiser-iat';
/** Only this upload set is ever sent: KiwiTeach's own questions, never a vendor's. */
const OWN_SET = 'kt-iat-bank-1';
/** Questions a signed-out visitor can attend in a test, as with a past paper. */
export const IAT_PREVIEW_COUNT = 10;

export type IatTestStats = {
  easy: number;
  medium: number;
  hard: number;
  class11: number;
  class12: number;
  chapters: number;
};

export type IatTest = {
  slug: string;
  kind: 'full' | 'subject' | 'chapter';
  subject?: string;
  chapter?: string;
  /** The chapter's name (chapter tests). */
  name?: string;
  title: string;
  ids: string[];
  stats: IatTestStats;
};

export const IAT_TESTS = data as IatTest[];
export const IAT_FULL_MOCKS = IAT_TESTS.filter((t) => t.kind === 'full');
export const IAT_SUBJECT_TESTS = IAT_TESTS.filter((t) => t.kind === 'subject');
export const IAT_CHAPTER_TESTS = IAT_TESTS.filter((t) => t.kind === 'chapter');
/** Questions in the whole series. */
export const IAT_SERIES_QUESTIONS = IAT_TESTS.reduce((n, t) => n + t.ids.length, 0);

const BY_SLUG = new Map(IAT_TESTS.map((t) => [t.slug, t]));

export const iatTest = (slug: string): IatTest | undefined => BY_SLUG.get(slug);

/** The test of a chapter page (/iiser/pyq/<subject>/<chapter>), if it has one. */
export const iatChapterTest = (subject: string, chapter: string): IatTest | undefined =>
  BY_SLUG.get(`iat-chapter-${subject}-${chapter}`);

/** Time for a test: three minutes a question, as in the exam (60 questions, 180 minutes). */
export const iatMinutes = (t: Pick<IatTest, 'ids'>) => t.ids.length * 3;

/**
 * Where a test opens: one page starts them all from the part after the #, which
 * search engines ignore, so there is no duplicate page per test.
 */
export const IAT_START_PATH = '/iiser/mock-test/start';
export const iatTestHref = (slug: string) => `${IAT_START_PATH}#test=${slug}`;
export const iatPdfHref = (name: string) => `${IAT_START_PATH}#pdf=${name}`;

/** The printable files (R2 mock-pdf/<name>.pdf): one per full mock, and the book of all of them. */
export const IAT_BOOK = 'iat-mock-test-book';
export const isIatPdf = (name: string) => name === IAT_BOOK || iatTest(name)?.kind === 'full';

/** The list the site shows: no question ids. */
export function iatTestList() {
  return IAT_TESTS.map(({ ids, ...t }) => ({
    ...t,
    question_count: ids.length,
    minutes: iatMinutes({ ids }),
  }));
}

/** A test's stored questions in test order: verified ones of our own set only. */
export async function iatTestRows(db: TenantDb, ids: readonly string[]) {
  const rows = await inChunks(ids, (part) =>
    storeFor(db, IAT_EXAM)
      .query.selectFrom('questions as q')
      .innerJoin('question_exams as qe', 'qe.question_id', 'q.id')
      .innerJoin('exams as e', 'e.id', 'qe.exam_id')
      .select([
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
      ])
      .where('e.slug', '=', IAT_EXAM)
      // The guard opens questions to visitors only when pinned to our own (decision 0030).
      .where('q.source', '=', 'kiwiteach')
      .where('q.status', '=', 'verified')
      .where(sql<string>`json_extract(q.meta, '$.upload_set')`, '=', OWN_SET)
      .where('q.id', 'in', part)
      .execute(),
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id, i) => {
    const r = byId.get(id);
    if (!r) return [];
    // No paper behind these: the paper fields of the shared row shape stay empty.
    return [
      {
        ...r,
        section: null,
        question_number: i + 1,
        year: 0,
        session: 'main',
        paper_code: '',
        exam_date: null,
        source_note: null,
      },
    ];
  });
}

/** A test's questions in the past-paper row shape the site's test already reads. */
export async function iatTestQuestions(db: TenantDb, ids: readonly string[]) {
  return (await iatTestRows(db, ids)).map((r) => {
    let chapter: string | null = null;
    try {
      chapter = (JSON.parse(r.meta) as { chapter?: string }).chapter ?? null;
    } catch {
      // Unreadable meta: the question goes without its chapter's name.
    }
    return {
      ...legacyRow(r),
      year: null,
      subject_name: r.subject.charAt(0).toUpperCase() + r.subject.slice(1),
      chapter_name: chapter,
      metadata: {},
    };
  });
}
