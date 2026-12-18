import {
  IISER_PYQ_YEARS,
  NEET_PYQ_YEAR_END,
  NEET_PYQ_YEAR_START,
  pathForIiserPyqYear,
  pathForNeetPyqYear,
} from '../../features/landing/marketingRoutes';

/** An exam whose past papers the site lists by year (NEET, the IISER Aptitude Test). */
export type PyqExam = {
  /** The exam's slug on the server (exams.slug). */
  slug: string;
  /** Its short name in titles: "NEET 2024", "IISER IAT 2024". */
  name: string;
  years: readonly number[];
  pathForYear: (year: number) => string;
  /** The exam's own pace: NEET 180 questions in 3 hours, IAT 60 in 3 hours. */
  secondsPerQuestion: number;
};

export const NEET_PYQ_EXAM: PyqExam = {
  slug: 'neet',
  name: 'NEET',
  years: Array.from(
    { length: NEET_PYQ_YEAR_END - NEET_PYQ_YEAR_START + 1 },
    (_, i) => NEET_PYQ_YEAR_START + i,
  ),
  pathForYear: pathForNeetPyqYear,
  secondsPerQuestion: 60,
};

export const IISER_PYQ_EXAM: PyqExam = {
  slug: 'iiser-iat',
  name: 'IISER IAT',
  years: IISER_PYQ_YEARS,
  pathForYear: pathForIiserPyqYear,
  secondsPerQuestion: 180,
};

/**
 * A test to open as soon as the past-papers page for that year mounts: set by a
 * hub's year card, so one click starts the paper instead of opening its page.
 */
let pendingStart: { slug: string; year: number } | null = null;

export function requestPyqTestStart(slug: string, year: number): void {
  pendingStart = { slug, year };
}

/** True once for the year a hub asked to start; clears the request. */
export function takePyqTestStart(slug: string, year: number): boolean {
  const match = pendingStart?.slug === slug && pendingStart.year === year;
  if (match) pendingStart = null;
  return match;
}
