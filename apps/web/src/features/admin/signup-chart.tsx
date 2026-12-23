import { type ResponseOf, routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { AdminLoading, PANEL } from './admin-kit';

type Stats = ResponseOf<typeof routes.userStats>;
type Day = Stats['days'][number];

const RANGES = [7, 30, 90] as const;

const sum = (days: Day[]) => days.reduce((n, d) => n + d.count, 0);
/** "2026-12-23" as "23 Dec". The date is already India's, so it is read as UTC. */
const short = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** The top of Admin > Users: the totals that matter, and signups per day. */
export function UserSummary() {
  const stats = useQuery({
    queryKey: ['admin-user-stats'],
    queryFn: ({ signal }) => api(routes.userStats, { signal }),
  });
  if (stats.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (stats.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(stats.error)}
      </p>
    );
  }
  const { days, total, teachers, students, activeWeek } = stats.data;
  const week = sum(days.slice(-7));
  const tiles = [
    {
      label: t('people.stat.total'),
      value: total,
      note: t('people.stat.split', {
        teachers,
        students,
        unset: total - teachers - students,
      }),
    },
    { label: t('people.stat.today'), value: sum(days.slice(-1)) },
    {
      label: t('people.stat.week'),
      value: week,
      note: t('people.stat.before', { count: sum(days.slice(-14, -7)) }),
    },
    { label: t('people.stat.active'), value: activeWeek, note: t('people.stat.activeNote') },
  ];
  return (
    <div className="grid min-w-0 gap-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className={`${PANEL} grid content-start gap-1 p-4`}>
            <dt className="text-kiwi-muted text-xs">{tile.label}</dt>
            <dd className="font-semibold text-2xl text-kiwi-text">
              {tile.value.toLocaleString('en-IN')}
            </dd>
            {tile.note && <dd className="text-[11px] text-kiwi-muted">{tile.note}</dd>}
          </div>
        ))}
      </dl>
      <SignupChart days={days} />
    </div>
  );
}

function SignupChart({ days }: { days: Day[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const shown = days.slice(-range);
  const max = Math.max(1, ...shown.map((d) => d.count));
  // About six dates fit under the columns on a phone; today is always one of them.
  const every = Math.ceil(range / 6);
  return (
    <section className={`${PANEL} grid min-w-0 gap-3 p-4`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-kiwi-text text-sm">
          {t('people.signups')}{' '}
          <span className="font-normal text-kiwi-muted text-xs">
            {t('people.signupsTotal', { count: sum(shown), days: range })}
          </span>
        </h2>
        <fieldset className="flex gap-1">
          <legend className="sr-only">{t('people.range.label')}</legend>
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={r === range}
              onClick={() => setRange(r)}
              className="rounded-md border border-transparent px-2.5 py-1 text-kiwi-muted text-xs hover:bg-kiwi-hover aria-pressed:border-kiwi-border-strong aria-pressed:font-semibold aria-pressed:text-kiwi-text"
            >
              {t('people.range.days', { days: r })}
            </button>
          ))}
        </fieldset>
      </header>
      <ol className={`flex h-40 items-end ${range === 90 ? 'gap-px' : 'gap-0.5'}`}>
        {shown.map((d, i) => {
          const label = `${short(d.date)}: ${t('people.signupCount', { count: d.count })}`;
          return (
            <li
              key={d.date}
              title={label}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded hover:bg-kiwi-hover"
            >
              <span className="sr-only">{label}</span>
              {d.count > 0 && (
                <span
                  aria-hidden="true"
                  className={`text-[10px] text-kiwi-text tabular-nums ${range === 90 ? 'hidden group-hover:block' : ''}`}
                >
                  {d.count}
                </span>
              )}
              <span
                className={`block w-full max-w-8 ${d.count > 0 ? 'rounded-t bg-[#257de0] dark:bg-[#338ced]' : 'bg-kiwi-border'}`}
                style={{ height: d.count > 0 ? `${(d.count / max) * 75}%` : '1px' }}
              />
              <span
                aria-hidden="true"
                className="flex h-4 w-0 justify-center whitespace-nowrap text-[10px] text-kiwi-muted"
              >
                {(shown.length - 1 - i) % every === 0 ? short(d.date) : ''}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
