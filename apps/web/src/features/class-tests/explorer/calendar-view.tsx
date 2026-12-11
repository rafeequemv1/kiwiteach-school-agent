import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { t } from '../../../i18n';
import type { ExplorerItem } from './types';

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const NAV =
  'inline-flex size-8 items-center justify-center rounded-md border border-kiwi-border bg-kiwi-surface text-kiwi-text-2 hover:bg-kiwi-hover';

/** Calendar: a month grid with each test on its date (the old TestsCalendarDemo.tsx). */
export function CalendarView({
  items,
  note,
  onOpen,
}: {
  items: ExplorerItem[];
  /** Which date the tests sit on, e.g. "Created date". */
  note: string;
  onOpen: (item: ExplorerItem) => void;
}) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const { label, weeks } = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < new Date(y, m, 1).getDay(); i++) cells.push(null);
    const days = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return {
      label: cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' }),
      weeks: rows,
    };
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<string, ExplorerItem[]>();
    for (const item of items) {
      const date = item.calendarDate === undefined ? item.date : item.calendarDate;
      if (date === null) continue;
      const key = ymd(new Date(date * 1000));
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Date(2023, 0, 1 + i).toLocaleString(undefined, { weekday: 'short' }),
      ),
    [],
  );

  return (
    <div className="flex h-full min-h-0 flex-col rounded-md border border-kiwi-border bg-kiwi-surface shadow-sm">
      <div className="flex items-center justify-between border-kiwi-border border-b bg-kiwi-surface-muted px-3 py-2">
        <div className="flex items-center gap-2">
          <CalendarDays aria-hidden="true" className="size-4 text-kiwi-muted" />
          <span className="font-medium text-kiwi-text text-sm">{t('wsTests.calendar')}</span>
          <span className="text-kiwi-muted text-xs">{note}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t('wsTests.prevMonth')}
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))}
            className={NAV}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <span className="min-w-[160px] text-center font-medium text-kiwi-text text-sm">
            {label}
          </span>
          <button
            type="button"
            aria-label={t('wsTests.nextMonth')}
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))}
            className={NAV}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-kiwi-border border-b bg-kiwi-surface-muted text-center font-medium text-[11px] text-kiwi-muted">
        {weekdays.map((d) => (
          <div key={d} className="border-kiwi-border border-r py-2 last:border-r-0">
            {d}
          </div>
        ))}
      </div>
      <div className="flex-1 overflow-auto p-2">
        {weeks.map((row) => (
          <div
            key={row.find(Boolean)?.toISOString()}
            className="grid grid-cols-7 border-kiwi-border border-b last:border-b-0"
          >
            {row.map((date, ci) => {
              if (!date) {
                return (
                  <div
                    key={`blank-${ci}`}
                    className="min-h-[88px] border-kiwi-border border-r bg-kiwi-bg last:border-r-0"
                  />
                );
              }
              const list = byDay.get(ymd(date)) ?? [];
              return (
                <div
                  key={ymd(date)}
                  className="min-h-[88px] border-kiwi-border border-r bg-kiwi-surface p-1 last:border-r-0"
                >
                  <div className="text-right font-medium text-kiwi-text-2 text-xs">
                    {date.getDate()}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {list.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpen(item)}
                        title={item.name}
                        className="block w-full truncate rounded border border-kiwi-border bg-kiwi-surface-muted px-1.5 py-0.5 text-left font-medium text-[10px] text-kiwi-text hover:border-kiwi-border-strong hover:bg-kiwi-hover"
                      >
                        {item.name}
                      </button>
                    ))}
                    {list.length > 3 && (
                      <p className="text-[9px] text-kiwi-faint">
                        {t('wsTests.more', { count: list.length - 3 })}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
