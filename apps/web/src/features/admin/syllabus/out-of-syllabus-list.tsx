import { routes } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { QuietButton } from '../../../ui';
import { failureText } from '../../review/errors';
import { EmptyState } from '../admin-kit';
import { ChartCard } from '../question-db/bars';
import { excerpt } from '../question-table/table-rows';

const PAGE_SIZE = 20;

/** The questions whose every topic is missing from this year's syllabus. */
export function OutOfSyllabusList({ syllabusId, year }: { syllabusId: string; year: number }) {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ['admin-out-of-syllabus', syllabusId, page],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.outOfSyllabusQuestions, {
        params: { syllabusId },
        query: { page, pageSize: PAGE_SIZE },
        signal,
      }),
  });
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <ChartCard
      title={t('examSyllabus.outsideTitle', { year })}
      note={t('examSyllabus.outsideHint')}
    >
      {list.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {list.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(list.error)}
        </p>
      )}
      {list.data && total === 0 && <EmptyState>{t('examSyllabus.outsideNone')}</EmptyState>}
      <ul className={`grid ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
        {(list.data?.rows ?? []).map((q) => (
          <li
            key={q.id}
            className="grid gap-x-4 gap-y-1 border-kiwi-border border-t py-2 text-xs first:border-t-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
          >
            <span className="grid min-w-0 gap-0.5">
              <span className="break-words text-kiwi-text">{excerpt(q.stem)}</span>
              <span className="break-all font-mono text-[10px] text-kiwi-muted">{q.id}</span>
            </span>
            <span className="grid min-w-0 content-start gap-0.5 text-kiwi-muted">
              <span className="break-words">
                <span className="capitalize">{q.subject}</span> ·{' '}
                {q.chapterName ?? t('examSyllabus.noChapter')}
              </span>
              <span className="break-words text-kiwi-text">{q.topics.join(', ')}</span>
            </span>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <QuietButton disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('own.prev')}
          </QuietButton>
          <span className="text-kiwi-muted">{t('qtable.page', { page, pages })}</span>
          <QuietButton disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('own.next')}
          </QuietButton>
        </div>
      )}
    </ChartCard>
  );
}
