import type { ReactNode } from 'react';
import { PANEL } from '../admin-kit';

/**
 * The bars of Admin > Question DB. Plain HTML: every bar has its name and
 * number written beside it, so nothing is told by colour alone.
 */

/** Text only, figure, figures in the options: always these colours, in this order. */
export const VISUAL_FILL = {
  text: 'bg-[#257de0] dark:bg-[#338ced]',
  figure: 'bg-[#f47230] dark:bg-[#e76624]',
  options: 'bg-[#00b894] dark:bg-[#00a888]',
} as const;

const percent = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

export function ChartCard({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${PANEL} grid min-w-0 content-start gap-3 p-4`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-kiwi-text text-sm">{title}</h2>
        {note && <span className="text-[11px] text-kiwi-muted">{note}</span>}
      </header>
      {children}
    </section>
  );
}

export interface Bar {
  id: string;
  label: string;
  count: number;
}

/** One measure, split into named groups: a row each, longest bar = the largest group. */
export function BarList({
  bars,
  onPick,
  picked,
  of,
}: {
  bars: Bar[];
  /** Makes each row a button. */
  onPick?: (id: string) => void;
  picked?: string;
  /** What the percentages are of, when the bars overlap; otherwise their sum. */
  of?: number;
}) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  const total = of ?? bars.reduce((n, b) => n + b.count, 0);
  return (
    <ul className="grid gap-2">
      {bars.map((b) => {
        const row = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-xs">
              <span className="min-w-0 truncate text-kiwi-text">{b.label}</span>
              <span className="shrink-0 text-kiwi-muted tabular-nums">
                <strong className="font-semibold text-kiwi-text">{b.count.toLocaleString()}</strong>{' '}
                · {percent(b.count, total)}%
              </span>
            </span>
            <span className="block h-2 overflow-hidden rounded-r bg-kiwi-surface-muted">
              <span
                className={`block h-full rounded-r ${VISUAL_FILL.text}`}
                style={{ width: `${(b.count / max) * 100}%` }}
              />
            </span>
          </>
        );
        return (
          <li key={b.id}>
            {onPick ? (
              <button
                type="button"
                aria-pressed={picked === b.id}
                onClick={() => onPick(b.id)}
                className="grid w-full gap-1 rounded-md px-1.5 py-1 text-left hover:bg-kiwi-hover aria-pressed:bg-kiwi-hover aria-pressed:ring-1 aria-pressed:ring-kiwi-border-strong"
              >
                {row}
              </button>
            ) : (
              <div className="grid gap-1 px-1.5 py-1">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Columns along a line of years. */
export function YearColumns({ years }: { years: { year: number; count: number }[] }) {
  const max = Math.max(1, ...years.map((y) => y.count));
  return (
    <ol className="flex h-44 items-end gap-1 overflow-x-auto pt-1">
      {years.map((y) => (
        <li
          key={y.year}
          className="flex h-full min-w-7 flex-1 flex-col items-center justify-end gap-1"
        >
          <span className="text-[10px] text-kiwi-text tabular-nums">{y.count}</span>
          <span
            className={`block w-full max-w-7 rounded-t ${VISUAL_FILL.text}`}
            style={{ height: `${(y.count / max) * 70}%` }}
          />
          <span className="text-[10px] text-kiwi-muted tabular-nums">{y.year}</span>
        </li>
      ))}
    </ol>
  );
}
