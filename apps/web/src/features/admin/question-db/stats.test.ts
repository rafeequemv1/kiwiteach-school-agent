import type { QuestionStatsChapter } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { sortChapters, subjectBars, totals } from './stats';

const chapter = (id: string, subjectName: string | null, live: number, review = 0) =>
  ({
    id,
    subjectName,
    live,
    review,
    sources: { pyq: live, kiwiteach: review },
  }) as unknown as QuestionStatsChapter;

const list = [chapter('a', 'Physics', 3), chapter('b', 'Botany', 5, 2), chapter('c', 'Physics', 1)];

describe('question DB counts', () => {
  it('adds up subjects, largest first', () => {
    expect(subjectBars(list).map((b) => [b.label, b.count])).toEqual([
      ['Botany', 7],
      ['Physics', 4],
    ]);
  });
  it('adds up sources across chapters', () => {
    expect(totals(list, (c) => c.sources)).toEqual([
      { id: 'pyq', count: 9 },
      { id: 'kiwiteach', count: 2 },
    ]);
  });
  it('sorts chapters without changing the syllabus order', () => {
    const ids = (sort: 'syllabus' | 'most' | 'fewest') => sortChapters(list, sort).map((c) => c.id);
    expect(ids('most')).toEqual(['b', 'a', 'c']);
    expect(ids('fewest')).toEqual(['c', 'a', 'b']);
    expect(ids('syllabus')).toEqual(['a', 'b', 'c']);
  });
});
