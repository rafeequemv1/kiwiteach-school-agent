import type { QuestionStatsChapter } from '@kiwiteach/shared';
import type { Bar } from './bars';

export type Sort = 'syllabus' | 'most' | 'fewest';

export const chapterTotal = (c: QuestionStatsChapter) => c.live + c.review;

export const sumOf = (list: QuestionStatsChapter[], of: (c: QuestionStatsChapter) => number) =>
  list.reduce((n, c) => n + of(c), 0);

/** Adds up a per-chapter record ({ pyq: 3, import: 9 }) and sorts the largest first. */
export function totals(
  list: QuestionStatsChapter[],
  of: (c: QuestionStatsChapter) => Record<string, number>,
): { id: string; count: number }[] {
  const sum = new Map<string, number>();
  for (const c of list) {
    for (const [id, n] of Object.entries(of(c))) sum.set(id, (sum.get(id) ?? 0) + n);
  }
  return [...sum].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

export const subjectBars = (list: QuestionStatsChapter[]): Bar[] =>
  totals(list, (c) => ({ [c.subjectName ?? '—']: chapterTotal(c) })).map((s) => ({
    ...s,
    label: s.id,
  }));

export function sortChapters(list: QuestionStatsChapter[], sort: Sort): QuestionStatsChapter[] {
  if (sort === 'syllabus') return list;
  const way = sort === 'most' ? -1 : 1;
  return [...list].sort((a, b) => way * (chapterTotal(a) - chapterTotal(b)));
}
