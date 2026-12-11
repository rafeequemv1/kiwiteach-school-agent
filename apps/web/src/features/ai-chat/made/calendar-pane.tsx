import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { t } from '../../../i18n';
import { TESTS_PATH } from '../../class-tests/paths';
import { useClassTests, useUpdateTest } from '../../class-tests/use-class-tests';
import { useOnlineExams } from '../../online-exams/use-online-exams';
import { usePath } from '../../shell/route';

/** A day as YYYY-MM-DD in the teacher's own time. */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface CalendarItem {
  id: string;
  name: string;
  day: string;
  kind: 'paper' | 'online';
}

/** The month's days in weeks from Sunday, with blanks before the 1st and after the last day. */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: first.getDay() }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// 4 January 2026 was a Sunday: the week's short day names in the teacher's language.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(2026, 0, 4 + i).toLocaleDateString(undefined, { weekday: 'short' }),
);
const SMALL =
  'inline-flex size-7 items-center justify-center rounded-md border border-kiwi-border bg-kiwi-surface text-kiwi-text-2 hover:bg-kiwi-hover';

/**
 * The old School Agent's calendar pane: the school's class tests on the day
 * they are scheduled and online exams on the day they open, a month at a
 * time. A class test can be dragged to another day to reschedule it.
 */
export function CalendarPane({ schoolId }: { schoolId: string }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [over, setOver] = useState<string | null>(null);
  const tests = useClassTests(schoolId);
  const exams = useOnlineExams(schoolId);
  const update = useUpdateTest(schoolId);
  const [, navigate] = usePath();

  const byDay = useMemo(() => {
    const items: CalendarItem[] = [
      ...(tests.data?.tests ?? []).flatMap((x) =>
        x.scheduledOn
          ? [{ id: x.id, name: x.name, day: x.scheduledOn, kind: 'paper' as const }]
          : [],
      ),
      ...(exams.data?.exams ?? []).map((e) => ({
        id: e.id,
        name: e.name,
        day: ymd(new Date(e.opensAt * 1000)),
        kind: 'online' as const,
      })),
    ];
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) map.set(item.day, [...(map.get(item.day) ?? []), item]);
    return map;
  }, [tests.data, exams.data]);

  const weeks = monthGrid(cursor.getFullYear(), cursor.getMonth());
  const label = cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const today = ymd(new Date());
  const loading = tests.isFetching || exams.isFetching;
  const move = (testId: string, day: string) =>
    update.mutate({ testId, scheduledOn: day, status: 'scheduled' });

  return (
    <section aria-label={t('skills.calendar')} className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2">
        <div className="min-w-0">
          <h2 className="font-semibold text-[13px]">{t('skills.calendar')}</h2>
          <p className="truncate text-[10.5px] text-kiwi-muted">{t('skills.calendarHint')}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t('skills.refresh')}
            aria-label={t('skills.refresh')}
            onClick={() => {
              void tests.refetch();
              void exams.refetch();
            }}
            className={SMALL}
          >
            <RefreshCw aria-hidden="true" className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => navigate(TESTS_PATH)}
            className="rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover"
          >
            {t('skills.classTests')}
          </button>
          <button
            type="button"
            aria-label={t('skills.prevMonth')}
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))}
            className={SMALL}
          >
            <ChevronLeft aria-hidden="true" className="size-3.5" />
          </button>
          <span className="min-w-[7.5rem] text-center font-medium text-[12px]">{label}</span>
          <button
            type="button"
            aria-label={t('skills.nextMonth')}
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))}
            className={SMALL}
          >
            <ChevronRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      </div>
      {update.isError && (
        <p role="alert" className="pb-1 text-[11px] text-kiwi-danger">
          {t('skills.moveFailed')}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-kiwi-border">
        <table aria-label={label} className="w-full table-fixed border-collapse">
          <thead>
            <tr className="border-kiwi-border border-b bg-kiwi-hover text-center font-medium text-[10px] text-kiwi-muted">
              {WEEKDAYS.map((d) => (
                <th key={d} scope="col" className="py-1.5 font-medium">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, wi) => (
              <tr key={wi} className="border-kiwi-border border-b last:border-b-0">
                {week.map((date, di) =>
                  date ? (
                    <Day
                      key={di}
                      date={date}
                      items={byDay.get(ymd(date)) ?? []}
                      today={ymd(date) === today}
                      over={over === ymd(date)}
                      onOver={(on) => setOver((o) => (on ? ymd(date) : o === ymd(date) ? null : o))}
                      onDrop={(id) => move(id, ymd(date))}
                    />
                  ) : (
                    <td key={di} className="h-[72px] bg-kiwi-hover/40" />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Day({
  date,
  items,
  today,
  over,
  onOver,
  onDrop,
}: {
  date: Date;
  items: CalendarItem[];
  today: boolean;
  over: boolean;
  onOver: (on: boolean) => void;
  onDrop: (testId: string) => void;
}) {
  const name = date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  return (
    <td
      aria-label={items.length ? `${name}: ${items.map((i) => i.name).join(', ')}` : name}
      onDragOver={(e) => {
        e.preventDefault();
        onOver(true);
      }}
      onDragLeave={() => onOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        onOver(false);
        const id = e.dataTransfer.getData('text/plain');
        if (id) onDrop(id);
      }}
      className={`h-[72px] border-kiwi-border border-r p-1 align-top last:border-r-0 ${over ? 'bg-sky-50 ring-1 ring-sky-300 ring-inset dark:bg-sky-500/10' : ''}`}
    >
      <div
        className={`text-right font-medium text-[10px] ${today ? 'text-brand-600' : 'text-kiwi-muted'}`}
      >
        {date.getDate()}
      </div>
      <div className="mt-0.5 grid gap-0.5">
        {items.slice(0, 3).map((item) => {
          const title = `${item.name} · ${item.kind === 'paper' ? t('skills.paperTest') : t('skills.onlineExam')}`;
          return item.kind === 'paper' ? (
            <button
              key={`p-${item.id}`}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', item.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              title={title}
              className="cursor-grab truncate rounded border border-sky-200 bg-sky-50 px-1 py-0.5 text-left font-medium text-[9.5px] text-slate-800"
            >
              {item.name}
            </button>
          ) : (
            <span
              key={`o-${item.id}`}
              title={title}
              className="truncate rounded border border-violet-200 bg-violet-50 px-1 py-0.5 font-medium text-[9.5px] text-slate-800"
            >
              {item.name}
            </span>
          );
        })}
        {items.length > 3 && (
          <p className="text-[9px] text-kiwi-faint">
            {t('skills.more', { count: items.length - 3 })}
          </p>
        )}
      </div>
    </td>
  );
}
