/**
 * NEET full mock tests built from the official past papers: each is 180
 * questions in the current pattern (Physics 45, Chemistry 45, Botany 45,
 * Zoology 45), chapters in proportion to their share of past questions,
 * questions from chapters removed from the syllabus left out, and no question
 * used in two mocks. The question ids are fixed in neet-mocks.json, made by
 * scripts/neet-mocks-pick.cjs from the published papers.
 */
import mocks from './neet-mocks.json';
import { mockStats } from './neet-tests';

export type NeetMock = { slug: string; title: string; ids: string[] };

export const NEET_MOCKS = mocks as NeetMock[];

/** Questions a signed-out visitor can attend in a mock, as with a past paper. */
export const MOCK_PREVIEW_COUNT = 10;

export function neetMock(slug: string): NeetMock | undefined {
  return NEET_MOCKS.find((m) => m.slug === slug);
}

/** The list the site shows: no question ids. */
export function neetMockList() {
  return NEET_MOCKS.map((m) => ({
    slug: m.slug,
    title: m.title,
    question_count: m.ids.length,
    stats: mockStats(m.slug) ?? null,
  }));
}
