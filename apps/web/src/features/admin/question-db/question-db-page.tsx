import { type QuestionStatsResponse, routes, STYLE_KINDS } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { Button } from '../../../ui';
import { AdminLoading, PANEL, SegmentedTabs } from '../admin-kit';
import { AdminQuestionTable } from '../question-table/question-table-page';
import { BarList, ChartCard, YearColumns } from './bars';
import { ChapterBars } from './chapter-bars';
import { chapterTotal, subjectBars, sumOf, totals } from './stats';

type Tab = 'overview' | 'questions';

function useQuestionStats(collectionId: string | null) {
  return useQuery({
    queryKey: ['admin-question-stats', collectionId],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.questionStats, { query: collectionId ? { collectionId } : {}, signal }),
  });
}

/**
 * Admin > Question DB: pick a bank (NEET, IISER…), see what it holds as
 * graphs, and open its questions in the table.
 */
export function AdminQuestionDb() {
  const [asked, setAsked] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [chapterId, setChapterId] = useState('');
  const stats = useQuestionStats(asked);
  if (stats.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (stats.isError) {
    return (
      <div className="grid justify-items-start gap-2 text-sm">
        <p role="alert">{t('qdb.loadFailed')}</p>
        <Button onClick={() => stats.refetch()}>{t('common.retry')}</Button>
      </div>
    );
  }
  const { all, collections, collectionId } = stats.data;
  if (!collectionId) return <AdminLoading>{t('kb.none')}</AdminLoading>;
  const current = asked ?? collectionId;
  return (
    <div className="grid min-w-0 gap-4">
      <p className={`${PANEL} flex flex-wrap items-baseline gap-x-3 gap-y-1 p-4`}>
        <span className="text-kiwi-muted text-sm">{t('qdb.all')}</span>
        <span className="font-semibold text-2xl text-kiwi-text tabular-nums">
          {t('qdb.allReady', { count: all.live.toLocaleString() })}
        </span>
        {all.drafts > 0 && (
          <span className="text-kiwi-muted text-sm tabular-nums">
            {t('qdb.allDrafts', { count: all.drafts.toLocaleString() })}
          </span>
        )}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t('qdb.bank')}</legend>
          {collections.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={k.id === current}
              onClick={() => {
                setAsked(k.id);
                setChapterId('');
              }}
              className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 text-left hover:bg-kiwi-hover aria-pressed:border-brand-600 aria-pressed:ring-1 aria-pressed:ring-brand-600"
            >
              <span className="block font-semibold text-kiwi-text text-sm">{k.name}</span>
              <span className="text-[11px] text-kiwi-muted tabular-nums">
                {t('qdb.questions', { count: k.count.toLocaleString() })}
              </span>
            </button>
          ))}
        </fieldset>
        <SegmentedTabs<Tab>
          label={t('qdb.view')}
          value={tab}
          onChange={(id) => {
            setTab(id);
            if (id === 'overview') setChapterId('');
          }}
          tabs={[
            { id: 'overview', label: t('qdb.tab.overview') },
            { id: 'questions', label: t('qdb.tab.questions') },
          ]}
        />
      </div>
      {tab === 'questions' ? (
        <AdminQuestionTable
          key={`${current}:${chapterId}`}
          collectionId={current}
          chapterId={chapterId}
        />
      ) : (
        <Overview
          key={current}
          data={stats.data}
          stale={stats.isPlaceholderData}
          onOpen={(id) => {
            setChapterId(id);
            setTab('questions');
          }}
        />
      )}
    </div>
  );
}

const SOURCES = ['pyq', 'import', 'kiwiteach', 'ai', 'reference'] as const;
const KINDS = [...STYLE_KINDS, 'other'] as const;
const VISUALS = ['text', 'figure', 'options'] as const;
const LEVELS = ['easy', 'medium', 'hard', 'unrated'] as const;

function Overview({
  data,
  stale,
  onOpen,
}: {
  data: QuestionStatsResponse;
  stale: boolean;
  onOpen: (chapterId: string) => void;
}) {
  const [subject, setSubject] = useState('');
  const inSubject = (name: string | null) => !subject || (name ?? '—') === subject;
  const list = data.chapters.filter((c) => inSubject(c.subjectName));
  const sources = totals(list, (c) => c.sources);
  const kinds = totals(list, (c) => c.kinds);
  const years = new Map<number, number>();
  for (const y of data.years) {
    if (inSubject(y.subjectName)) years.set(y.year, (years.get(y.year) ?? 0) + y.count);
  }
  const count = (rows: { id: string; count: number }[], id: string) =>
    rows.find((r) => r.id === id)?.count ?? 0;
  const tiles = [
    [t('qdb.total'), sumOf(list, chapterTotal)],
    [t('qdb.live'), sumOf(list, (c) => c.live)],
    [t('qdb.review'), sumOf(list, (c) => c.review)],
    [t('qdb.chapterCount'), list.length],
    [t('qdb.emptyChapters'), list.filter((c) => chapterTotal(c) === 0).length],
  ] as const;
  return (
    <div className={`grid min-w-0 gap-4 ${stale ? 'opacity-60' : ''}`}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value]) => (
          <div key={label} className={`${PANEL} grid gap-1 p-4`}>
            <dt className="text-kiwi-muted text-xs">{label}</dt>
            <dd className="font-semibold text-2xl text-kiwi-text">{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6 xl:*:col-span-2 xl:[&>:nth-child(4)]:col-span-3 xl:[&>:nth-child(5)]:col-span-3">
        <ChartCard title={t('qdb.bySubject')} note={t('qdb.subjectHint')}>
          <BarList
            bars={subjectBars(data.chapters)}
            picked={subject}
            onPick={(id) => setSubject(id === subject ? '' : id)}
          />
        </ChartCard>
        <ChartCard title={t('qdb.byVisual')} {...(subject && { note: subject })}>
          <BarList
            bars={VISUALS.map((v) => ({
              id: v,
              label: t(`bank.visual.${v}`),
              count: sumOf(list, (c) => c[v]),
            }))}
          />
        </ChartCard>
        <ChartCard title={t('qdb.bySource')} {...(subject && { note: subject })}>
          <BarList
            bars={SOURCES.filter((s) => count(sources, s) > 0).map((s) => ({
              id: s,
              label: t(`qdb.source.${s}`),
              count: count(sources, s),
            }))}
          />
        </ChartCard>
        <ChartCard title={t('qdb.byDifficulty')} {...(subject && { note: subject })}>
          <BarList
            bars={LEVELS.map((l) => ({
              id: l,
              label: t(`qdb.level.${l}`),
              count: sumOf(list, (c) => c[l]),
            }))}
          />
        </ChartCard>
        <ChartCard title={t('qdb.byKind')} {...(subject && { note: subject })}>
          <BarList
            bars={KINDS.filter((k) => count(kinds, k) > 0).map((k) => ({
              id: k,
              label: t(`bank.kind.${k}`),
              count: count(kinds, k),
            }))}
          />
        </ChartCard>
      </div>
      {years.size > 0 && (
        <ChartCard title={t('qdb.byYear')} {...(subject && { note: subject })}>
          <YearColumns
            years={[...years]
              .map(([year, n]) => ({ year, count: n }))
              .sort((a, b) => a.year - b.year)}
          />
        </ChartCard>
      )}
      <ChapterBars chapters={list} onOpen={onOpen} />
    </div>
  );
}
