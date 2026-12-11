import { Search, UserSearch } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { Panel } from '../../workspace';
import { usePath } from '../shell/route';
import { classReportPath, studentReportPath } from '../students/paths';
import { type Merit, type MeritRow, merit, rankRows } from './merit';

const RANK_TONE = [
  'border border-amber-200 bg-amber-100 text-amber-700 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300',
  'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
];
const PILL = 'inline-block rounded-full px-2.5 py-0.5 font-semibold text-[10px] uppercase';
const MERIT_TONE: Record<Merit, string> = {
  distinction: 'bg-brand-500/15 text-brand-700 dark:text-indigo-300',
  proficient: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  foundational: 'bg-kiwi-surface-muted text-kiwi-text-2 border border-kiwi-border',
};
const barTone = (p: number) =>
  p > 75 ? 'bg-emerald-500' : p > 50 ? 'bg-amber-500' : 'bg-rose-500';
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
const INPUT =
  'w-full rounded-md border border-kiwi-border bg-kiwi-surface py-2 font-medium text-kiwi-text text-xs shadow-sm outline-none placeholder:text-kiwi-faint focus:border-kiwi-border-strong';

/** The old student leaderboard: search, campus filter, and the ranked table. */
export function Leaderboard({
  rows,
  schools,
  initialSchool,
  truncated,
}: {
  rows: MeritRow[];
  schools: { id: string; name: string }[];
  initialSchool: string;
  truncated: boolean;
}) {
  const [, navigate] = usePath();
  const [query, setQuery] = useState('');
  const [school, setSchool] = useState(initialSchool);
  const ranked = rankRows(rows, query, school);

  return (
    <Panel title={t('ws.reports.leaderboard')}>
      <div className="grid gap-4 border-kiwi-border border-b bg-kiwi-surface-muted/50 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6">
        <p className="text-[13px] text-kiwi-muted leading-relaxed md:min-w-0">
          {t('ws.reports.leaderboardAbout')}
          {truncated && <span className="block text-[11px]">{t('ws.reports.truncated')}</span>}
        </p>
        <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 md:w-max">
          <div className="relative w-full min-w-0 sm:w-64">
            <Search
              aria-hidden="true"
              className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-kiwi-faint"
            />
            <input
              type="search"
              aria-label={t('ws.reports.search')}
              placeholder={t('ws.reports.search')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${INPUT} pr-4 pl-10`}
            />
          </div>
          <select
            aria-label={t('ws.reports.campus')}
            value={school}
            onChange={(e) => setSchool(e.target.value)}
            className={`${INPUT} shrink-0 px-4 sm:w-auto sm:min-w-[11rem]`}
          >
            <option value="all">{t('ws.reports.allCampuses')}</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-kiwi-border border-b bg-kiwi-surface-muted font-medium text-[11px] text-kiwi-muted uppercase tracking-wide">
              <th className="w-16 px-8 py-4">{t('ws.reports.col.rank')}</th>
              <th className="px-4 py-4">{t('ws.reports.col.student')}</th>
              <th className="px-4 py-4">{t('ws.reports.col.classCampus')}</th>
              <th className="px-4 py-4 text-center">{t('ws.reports.col.tests')}</th>
              <th className="px-4 py-4">{t('ws.reports.col.efficiency')}</th>
              <th className="px-8 py-4 text-right">{t('ws.reports.col.merit')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kiwi-border">
            {ranked.map((s, idx) => {
              const band = merit(s.avgAccuracy);
              return (
                <tr key={s.id} className="transition-colors hover:bg-kiwi-hover/40">
                  <td className="px-8 py-5">
                    <div
                      className={`flex size-8 items-center justify-center rounded-full font-black text-xs ${RANK_TONE[idx] ?? 'bg-kiwi-surface-muted text-kiwi-faint'}`}
                    >
                      {idx + 1}
                    </div>
                  </td>
                  <td className="px-4 py-5">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-kiwi-border bg-kiwi-surface-muted font-bold text-kiwi-text-2 text-xs shadow-inner"
                      >
                        {initials(s.name)}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(studentReportPath(s.schoolId, s.id))}
                          className="block text-left font-black text-kiwi-text text-sm leading-tight hover:underline"
                        >
                          {s.name}
                        </button>
                        <span className="font-bold text-[9px] text-kiwi-faint uppercase tracking-tighter">
                          {s.email ?? s.rollNumber ?? ''}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-5">
                    {s.classId && s.className ? (
                      <button
                        type="button"
                        onClick={() => navigate(classReportPath(s.schoolId, s.classId ?? ''))}
                        className={`${PILL} mb-1 block w-fit bg-sky-100 text-sky-700 tracking-wide hover:underline dark:bg-sky-950 dark:text-sky-300`}
                      >
                        {s.className}
                      </button>
                    ) : (
                      <span
                        className={`${PILL} mb-1 block w-fit border border-kiwi-border bg-kiwi-surface-muted text-kiwi-text-2 tracking-wide`}
                      >
                        {t('ws.reports.unassigned')}
                      </span>
                    )}
                    <span className="font-bold text-[9px] text-kiwi-faint uppercase">
                      {s.schoolName}
                    </span>
                  </td>
                  <td className="px-4 py-5 text-center">
                    <span className="font-black text-kiwi-text text-sm">{s.testCount}</span>
                  </td>
                  <td className="px-4 py-5">
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-kiwi-surface-muted">
                        <div
                          className={`h-full transition-all duration-1000 ${barTone(s.avgAccuracy)}`}
                          style={{ width: `${Math.max(0, Math.min(100, s.avgAccuracy))}%` }}
                        />
                      </div>
                      <span className="font-black text-kiwi-text-2 text-xs">{s.avgAccuracy}%</span>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <span className={`${PILL} tracking-widest ${MERIT_TONE[band]}`}>
                      {t(`ws.reports.merit.${band}`)}
                    </span>
                  </td>
                </tr>
              );
            })}
            {ranked.length === 0 && (
              <tr>
                <td colSpan={6} className="py-24 text-center">
                  <UserSearch
                    aria-hidden="true"
                    className="mx-auto mb-4 size-16 text-kiwi-border-strong"
                    strokeWidth={1.25}
                  />
                  <p className="font-black text-kiwi-faint text-sm uppercase tracking-[0.2em]">
                    {t('ws.reports.noRecords')}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
