/**
 * NEET chapter tests and subject tests built from the official past papers, and the stats
 * shown on the full mocks. The question ids are fixed in neet-tests.json, made by
 * scripts/neet-tests-pick.cjs: a chapter test is the chapter's newest questions (at most 45),
 * a subject test 45 questions of one subject spread over its chapters. No question in them
 * is in a full mock, so the mocks stay unseen.
 */
import data from './neet-tests.json';

export type TestStats = {
  easy: number;
  medium: number;
  hard: number;
  class11: number;
  class12: number;
  chapters: number;
  from: number;
  to: number;
};

export type NeetTest = {
  slug: string;
  kind: 'chapter' | 'subject';
  subject: string;
  chapter?: string;
  title: string;
  ids: string[];
  stats: TestStats;
};

export const NEET_TESTS = data.tests as NeetTest[];

const MOCK_STATS = new Map(
  (data.mocks as { slug: string; stats: TestStats }[]).map((m) => [m.slug, m.stats]),
);

/** A full mock's difficulty, class and year spread. */
export function mockStats(slug: string): TestStats | undefined {
  return MOCK_STATS.get(slug);
}

export function neetTest(slug: string): NeetTest | undefined {
  return NEET_TESTS.find((t) => t.slug === slug);
}

/** The chapter test of a chapter page (/neet/pyq/<subject>/<chapter>), if it has one. */
export function chapterTest(subject: string, chapter: string): NeetTest | undefined {
  return NEET_TESTS.find(
    (t) => t.kind === 'chapter' && t.subject === subject && t.chapter === chapter,
  );
}

/**
 * Where a test opens on the site: the mock-tests page starts it from #test=.
 * Not a ?test= query: search engines listed one duplicate page per test.
 */
export function testHref(slug: string): string {
  return `/neet/mock-tests#test=${slug}`;
}

/** The list the site shows: no question ids. */
export function neetTestList() {
  return NEET_TESTS.map((t) => ({
    slug: t.slug,
    kind: t.kind,
    subject: t.subject,
    chapter: t.chapter ?? null,
    title: t.title,
    question_count: t.ids.length,
    stats: t.stats,
  }));
}
