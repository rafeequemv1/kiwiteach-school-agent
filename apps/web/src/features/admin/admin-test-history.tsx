import { routes, TEST_KINDS, type TestAttemptRow, USAGE_PAGE } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { AdminLoading, Chip, EmptyState, INPUT, PANEL, TD, TH, THEAD } from './admin-kit';
import { dateTime, Pager } from './pager';
import { BarList, ChartCard } from './question-db/bars';

type Kind = (typeof TEST_KINDS)[number];

/** Admin > Test history: who took which test, by exam, with their score. */
export function AdminTestHistory() {
  const [exam, setExam] = useState('');
  const [kind, setKind] = useState<Kind | ''>('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const q = useDeferredValue(search.trim());
  const history = useQuery({
    queryKey: ['admin-test-history', exam, kind, q, offset],
    queryFn: ({ signal }) =>
      api(routes.testHistory, {
        query: { exam: exam || undefined, kind: kind || undefined, q: q || undefined, offset },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
  if (history.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (history.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(history.error)}
      </p>
    );
  }
  const { totals, exams, top, attempts, total } = history.data;
  if (totals.started === 0) return <EmptyState icon={History}>{t('testHistory.none')}</EmptyState>;
  const pickExam = (id: string) => {
    setExam(id);
    setOffset(0);
  };
  const tiles = [
    { label: t('testHistory.started'), value: totals.started },
    { label: t('testHistory.submitted'), value: totals.submitted },
    { label: t('testHistory.people'), value: totals.people },
    { label: t('testHistory.week'), value: totals.week },
  ];
  return (
    <div className="grid min-w-0 gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className={`${PANEL} grid content-start gap-1 p-4`}>
            <dt className="text-kiwi-muted text-xs">{tile.label}</dt>
            <dd className="font-semibold text-2xl text-kiwi-text">
              {tile.value.toLocaleString('en-IN')}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard title={t('testHistory.byExam')} note={t('testHistory.byExamHint')}>
          <BarList
            bars={exams.map((e) => ({ id: e.id, label: e.name, count: e.count }))}
            picked={exam}
            onPick={(id) => pickExam(id === exam ? '' : id)}
          />
        </ChartCard>
        <ChartCard title={t('testHistory.top')}>
          <BarList
            of={totals.started}
            bars={top.map((r) => ({
              id: r.id,
              label: t(r.people === 1 ? 'testHistory.onePerson' : 'testHistory.topPeople', {
                title: r.title,
                people: r.people,
              }),
              count: r.count,
            }))}
          />
        </ChartCard>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_13rem_13rem]">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setOffset(0);
          }}
          placeholder={t('testHistory.search')}
          aria-label={t('testHistory.search')}
          className={INPUT}
        />
        <select
          value={exam}
          aria-label={t('testHistory.exam')}
          onChange={(e) => pickExam(e.target.value)}
          className={INPUT}
        >
          <option value="">{t('testHistory.allExams')}</option>
          {exams.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <select
          value={kind}
          aria-label={t('testHistory.kind')}
          onChange={(e) => {
            setKind(e.target.value as Kind | '');
            setOffset(0);
          }}
          className={INPUT}
        >
          <option value="">{t('testHistory.allKinds')}</option>
          {TEST_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`testHistory.kind.${k}`)}
            </option>
          ))}
        </select>
      </div>
      {attempts.length === 0 ? (
        <EmptyState icon={History}>{t('testHistory.noMatch')}</EmptyState>
      ) : (
        <AttemptTable attempts={attempts} />
      )}
      <Pager
        offset={offset}
        shown={attempts.length}
        total={total}
        size={USAGE_PAGE}
        onOffset={setOffset}
      />
    </div>
  );
}

function AttemptTable({ attempts }: { attempts: TestAttemptRow[] }) {
  return (
    <div className={`${PANEL} overflow-x-auto`}>
      <table className="w-full min-w-3xl text-left text-xs">
        <thead className={THEAD}>
          <tr>
            {(['person', 'test', 'result', 'time', 'when'] as const).map((c) => (
              <th key={c} className={TH}>
                {t(`testHistory.col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {attempts.map((a) => (
            <tr key={a.id} className="border-kiwi-border border-t">
              <td className={TD}>
                <span className="grid">
                  <span className="font-semibold text-kiwi-text text-sm">
                    {a.displayName ?? t('adminUi.unnamed')}
                  </span>
                  <span className="text-kiwi-muted">{a.email}</span>
                </span>
              </td>
              <td className={TD}>
                <span className="grid">
                  <span className="text-kiwi-text text-sm">{a.title}</span>
                  <span className="text-kiwi-muted">
                    {a.examName} · {t(`testHistory.kind.${a.kind}`)}
                  </span>
                </span>
              </td>
              <td className={TD}>
                {a.submittedAt === null || a.score === null ? (
                  <Chip tone="amber">{t('testHistory.open')}</Chip>
                ) : (
                  <span className="grid tabular-nums">
                    <span className="font-semibold text-kiwi-text text-sm">
                      {t('testHistory.score', { score: a.score, max: a.maxScore ?? 0 })}
                    </span>
                    <span className="text-kiwi-muted">
                      {t('testHistory.counts', {
                        correct: a.correct ?? 0,
                        wrong: a.wrong ?? 0,
                        blank: a.questionCount - (a.correct ?? 0) - (a.wrong ?? 0),
                      })}
                    </span>
                  </span>
                )}
              </td>
              <td className={`${TD} text-kiwi-muted tabular-nums`}>
                {a.durationSeconds === null ? '' : timeTaken(a.durationSeconds)}
              </td>
              <td className={`${TD} whitespace-nowrap text-kiwi-muted`}>{dateTime(a.startedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const timeTaken = (seconds: number) =>
  seconds < 60
    ? t('testHistory.underMinute')
    : t('testHistory.minutes', { minutes: Math.round(seconds / 60) });
