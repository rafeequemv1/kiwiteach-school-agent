import { School } from 'lucide-react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { PAGE, PageHeader, Panel } from '../../workspace';
import { Leaderboard } from './leaderboard';
import { type CampusStat, campusStats, globalStats, meritRows } from './merit';
import { useDashboardData } from './use-dashboard';

/** The old reports dashboard: header stats, campus comparison, student leaderboard. */
export function ReportsDashboard({
  schools,
  initialSchool,
}: {
  schools: { id: string; name: string }[];
  initialSchool: string;
}) {
  const data = useDashboardData(schools);
  const rows = meritRows(data.campuses);
  const totals = globalStats(rows);
  const campuses = campusStats(data.campuses, rows);

  const stats = [
    {
      label: t('ws.reports.stat.students'),
      value: totals.students,
      tone: 'text-sky-700 dark:text-sky-400',
    },
    {
      label: t('ws.reports.stat.tests'),
      value: totals.tests,
      tone: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: t('ws.reports.stat.avg'),
      value: `${totals.avgAccuracy}%`,
      tone: 'text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <div className={`${PAGE} overflow-hidden`}>
      <PageHeader
        title={t('section.reports')}
        subtitle={t('ws.reports.subtitle')}
        actions={
          <dl className="inline-flex rounded-md border border-kiwi-border bg-kiwi-surface p-0.5 shadow-sm">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className={`flex min-w-[88px] flex-col items-center px-4 py-2 ${i < stats.length - 1 ? 'border-kiwi-border border-r' : ''}`}
              >
                <dt className="mb-0.5 font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
                  {s.label}
                </dt>
                <dd className={`font-semibold text-lg tabular-nums ${s.tone}`}>{s.value}</dd>
              </div>
            ))}
          </dl>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-8">
        <div className="mx-auto w-full max-w-6xl space-y-4">
          {data.isError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 text-sm dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {t('ws.reports.loadFailed')}
              <Button onClick={data.refetch}>{t('common.retry')}</Button>
            </div>
          )}
          {data.isPending ? (
            <div role="status" aria-label={t('common.loading')} className="space-y-4">
              <div className="h-32 animate-pulse rounded-md border border-kiwi-border bg-kiwi-surface-muted" />
              <div className="h-64 animate-pulse rounded-md border border-kiwi-border bg-kiwi-surface-muted" />
            </div>
          ) : (
            <>
              <Panel title={t('ws.reports.campusComparison')}>
                <CampusCards campuses={campuses} />
              </Panel>
              <Leaderboard
                rows={rows}
                schools={schools}
                initialSchool={initialSchool}
                truncated={data.truncated}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CampusCards({ campuses }: { campuses: CampusStat[] }) {
  if (campuses.length === 0) {
    return <p className="p-4 text-kiwi-muted text-sm">{t('ws.reports.noCampus')}</p>;
  }
  return (
    <ul className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 md:grid-cols-3">
      {campuses.map((c) => (
        <li
          key={c.id}
          className="group rounded-md border border-kiwi-border bg-kiwi-surface-muted/40 p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="mb-4 flex items-start justify-between">
            <div className="flex size-12 items-center justify-center rounded-md border border-kiwi-border bg-kiwi-surface text-kiwi-text-2 shadow-sm transition-transform group-hover:scale-[1.02]">
              <School aria-hidden="true" className="size-[26px]" />
            </div>
            <div className="text-right">
              <span className="mb-0.5 block font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
                {t('ws.reports.avgAccuracy')}
              </span>
              <span className="font-semibold text-2xl text-kiwi-text">{c.avgAccuracy}%</span>
            </div>
          </div>
          <h3 className="mb-1 truncate font-semibold text-kiwi-text text-sm">{c.name}</h3>
          <p className="mb-4 text-[11px] text-kiwi-muted">
            {t('ws.reports.studentCount', { count: c.studentCount })}
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-kiwi-border">
            <div
              className="h-full bg-zinc-800 transition-all duration-1000 dark:bg-zinc-200"
              style={{ width: `${Math.max(0, Math.min(100, c.avgAccuracy))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
