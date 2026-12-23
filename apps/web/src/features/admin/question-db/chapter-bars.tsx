import type { QuestionStatsChapter } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { SELECT } from '../../question-bank/chapter-picker';
import { ChartCard, VISUAL_FILL } from './bars';
import { chapterTotal, type Sort, sortChapters } from './stats';

const PARTS = ['text', 'figure', 'options'] as const;
const SORTS: Sort[] = ['syllabus', 'most', 'fewest'];

/** A bar per chapter, split by where its pictures are; clicking one opens its questions. */
export function ChapterBars({
  chapters,
  onOpen,
}: {
  chapters: QuestionStatsChapter[];
  onOpen: (chapterId: string) => void;
}) {
  const [sort, setSort] = useState<Sort>('syllabus');
  const max = Math.max(1, ...chapters.map(chapterTotal));
  return (
    <ChartCard title={t('qdb.chapters')} note={t('qdb.chaptersHint')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-kiwi-text text-xs">
          {PARTS.map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`size-2.5 rounded-sm ${VISUAL_FILL[p]}`} />
              {t(`bank.visual.${p}`)}
            </li>
          ))}
        </ul>
        <select
          aria-label={t('qdb.sort')}
          className={`${SELECT} w-auto`}
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          {SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`qdb.sort.${s}`)}
            </option>
          ))}
        </select>
      </div>
      <ul className="grid gap-0.5">
        {sortChapters(chapters, sort).map((c) => {
          const total = chapterTotal(c);
          const split = PARTS.map((p) => `${t(`bank.visual.${p}`)}: ${c[p]}`).join(', ');
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpen(c.id)}
                title={`${c.name}\n${split}\n${t('qdb.liveReview', { live: c.live, review: c.review })}`}
                className="grid w-full grid-cols-[minmax(0,1fr)_3rem] items-center gap-x-3 gap-y-1 rounded-md px-1.5 py-1 text-left text-xs hover:bg-kiwi-hover sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_3rem]"
              >
                <span className="truncate text-kiwi-text">{c.name}</span>
                <span className="order-3 col-span-2 flex h-3 gap-0.5 sm:order-none sm:col-span-1">
                  {PARTS.map((p) =>
                    c[p] > 0 ? (
                      <span
                        key={p}
                        className={`h-full last:rounded-r ${VISUAL_FILL[p]}`}
                        style={{ width: `${(c[p] / max) * 100}%` }}
                      />
                    ) : null,
                  )}
                </span>
                <span className="text-right font-semibold text-kiwi-text tabular-nums">
                  {total.toLocaleString()}
                </span>
                <span className="sr-only">{split}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </ChartCard>
  );
}
