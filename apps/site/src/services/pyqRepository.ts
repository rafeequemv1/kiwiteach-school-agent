import type { Scoring } from '@kiwiteach/questions/scoring';
import { kiwiApi } from '@/lib/kiwiApi';

export type PyqFilterOptions = {
  years: number[];
  subjects: string[];
};

export type PyqYearCount = {
  year: number;
  question_count: number | string;
};

export type PyqPracticeRow = {
  id: string;
  question_text: string;
  options: unknown;
  option_image_urls?: Record<string, string> | null;
  correct_index: number | null;
  explanation: string | null;
  question_type: string | null;
  difficulty: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  tags?: string[] | null;
  year: number | null;
};

export type PyqYearQuestionRow = PyqPracticeRow & {
  choice_a: string | null;
  choice_b: string | null;
  choice_c: string | null;
  choice_d: string | null;
  correct_answer: string | null;
  question_format: string | null;
  paper_code: string | null;
  image_url: string | null;
  stem_image_urls?: Record<string, string> | null;
  column_a?: string[] | null;
  column_b?: string[] | null;
  source_figure_url: string | null;
  scoring?: Scoring;
  table?: { head: string[]; rows: string[][]; after?: string };
  explanation_figure?: { url: string; note?: string };
  metadata: Record<string, unknown> | null;
};

export const PYQ_PRACTICE_SELECT =
  'id, question_text, options, correct_index, explanation, question_type, difficulty, subject_name, chapter_name, topic_tag, tags, year';

export const PYQ_YEAR_QUESTION_SELECT =
  'id, question_text, options, choice_a, choice_b, choice_c, choice_d, correct_answer, correct_index, explanation, question_type, question_format, difficulty, subject_name, chapter_name, topic_tag, tags, year, paper_code, image_url, source_figure_url, metadata';

function normalizeNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value.map((item) => Number(item)).filter((item) => Number.isFinite(item))
    : [];
}

function normalizeStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item ?? '').trim()).filter(Boolean) : [];
}

export async function fetchPyqFilterOptions(): Promise<PyqFilterOptions> {
  const data = await kiwiApi<{ years?: unknown; subjects?: unknown }>(
    '/api/content/pyq/filter-options',
  );
  return {
    years: normalizeNumberArray(data.years),
    subjects: normalizeStringArray(data.subjects),
  };
}

export async function fetchPyqPracticeQuestions(input: {
  year?: number | null;
  subjectName?: string | null;
  limit: number;
}): Promise<PyqPracticeRow[]> {
  const limit = Math.max(1, Math.min(Math.floor(input.limit) || 25, 100));
  const params = new URLSearchParams({ limit: String(limit) });
  if (input.year) params.set('year', String(input.year));
  if (input.subjectName) params.set('subject', input.subjectName);
  return kiwiApi<PyqPracticeRow[]>(`/api/content/pyq/practice?${params}`);
}

/** The exam's slug as a query string ('' for NEET, the server's default). */
function examQuery(exam: string | undefined, joiner: '?' | '&'): string {
  return exam && exam !== 'neet' ? `${joiner}exam=${encodeURIComponent(exam)}` : '';
}

export async function fetchPyqYearCounts(
  minYear = 2012,
  maxYear = 2026,
  exam?: string,
): Promise<Record<number, number>> {
  const data = await kiwiApi<PyqYearCount[]>(
    `/api/public/pyq/year-counts?min=${minYear}&max=${maxYear}${examQuery(exam, '&')}`,
  );
  const out: Record<number, number> = {};
  for (const row of data) {
    const year = Number(row.year);
    if (Number.isFinite(year)) out[year] = Number(row.question_count) || 0;
  }
  return out;
}

export async function fetchPyqYearQuestions(
  year: number,
  limit = 300,
  exam?: string,
): Promise<PyqYearQuestionRow[]> {
  const safeLimit = Math.max(1, Math.min(Math.floor(limit) || 300, 500));
  return kiwiApi<PyqYearQuestionRow[]>(
    `/api/content/pyq/years/${year}?limit=${safeLimit}${examQuery(exam, '&')}`,
  );
}

/** The first questions of a year's paper, open to visitors who have not signed in. */
export async function fetchPyqYearPreview(
  year: number,
  exam?: string,
): Promise<PyqYearQuestionRow[]> {
  return kiwiApi<PyqYearQuestionRow[]>(
    `/api/public/pyq/years/${year}/preview${examQuery(exam, '?')}`,
  );
}
