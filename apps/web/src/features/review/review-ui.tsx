import { REVIEW_FLAGS, type ReviewMark } from '@kiwiteach/shared';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { MathText } from '../question-bank/math';

/**
 * The old Review page's pieces (AdminReviewHome): a white header with the
 * title, a dark segmented switch and Refresh, small uppercase filter labels
 * and round chips; then side lists and a detail pane.
 */

export const MINI_LABEL =
  'mb-0.5 block font-semibold text-[9px] text-kiwi-muted uppercase tracking-wide';
export const MINI_SELECT =
  'h-8 w-full min-w-0 rounded-md border border-kiwi-border bg-kiwi-surface px-2 font-medium text-[11px] text-kiwi-text outline-none disabled:opacity-50';
export const PANE_HEAD =
  'flex shrink-0 items-center justify-between gap-2 border-kiwi-border border-b px-3 py-2';
export const PANE_TITLE = 'font-semibold text-[10px] text-kiwi-muted uppercase tracking-wide';
export const SMALL_ACTION =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 font-bold text-[10px] text-kiwi-text-2 uppercase tracking-wide hover:bg-kiwi-hover disabled:opacity-50';
export const APPROVE =
  'rounded-md bg-emerald-600 px-2.5 py-1.5 font-bold text-[10px] text-white uppercase tracking-wide hover:bg-emerald-700 disabled:opacity-50';
export const DANGER_ACTION =
  'rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-[10px] text-rose-800 uppercase tracking-wide hover:bg-rose-100 disabled:opacity-50 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300';
export const EMPTY_TEXT =
  'px-3 py-8 text-center font-semibold text-[11px] text-kiwi-faint uppercase tracking-wider';

export function ReviewHeader({
  title,
  hint,
  switcher,
  onRefresh,
  refreshing,
  children,
}: {
  title: string;
  hint: string;
  switcher?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="shrink-0 border-kiwi-border border-b bg-kiwi-surface px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-bold text-base text-kiwi-text tracking-tight">{title}</h1>
          <p className="mt-0.5 text-[11px] text-kiwi-muted">{hint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {switcher}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 font-semibold text-[10px] text-kiwi-text-2 uppercase tracking-wide hover:bg-kiwi-hover disabled:opacity-50"
            >
              <RefreshCw aria-hidden="true" className="size-3" />
              {t('adminUi.refresh')}
            </button>
          )}
        </div>
      </div>
      {children}
    </header>
  );
}

/** The old dark-pill segmented switch (Reviews · All questions · Report). */
export function DarkSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset className="inline-flex rounded-md border border-kiwi-border p-0.5">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className="rounded px-2.5 py-1 font-semibold text-[10px] text-kiwi-muted uppercase tracking-wide hover:bg-kiwi-hover aria-pressed:bg-zinc-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-zinc-900"
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}

/** The old round filter chip (All outcomes, Has issues …). */
export function FilterChip({
  on,
  tone = 'dark',
  onClick,
  children,
}: {
  on: boolean;
  tone?: 'dark' | 'rose' | 'emerald';
  onClick: () => void;
  children: ReactNode;
}) {
  const active = {
    dark: 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900',
    rose: 'border-rose-500 bg-rose-500 text-white',
    emerald: 'border-emerald-600 bg-emerald-600 text-white',
  }[tone];
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 font-bold text-[9px] uppercase tracking-wide ${
        on ? active : 'border-kiwi-border bg-kiwi-surface text-kiwi-muted hover:bg-kiwi-hover'
      }`}
    >
      {children}
    </button>
  );
}

const STATUS_CHIP = {
  open: 'bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200',
  approved: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200',
  dismissed: 'bg-kiwi-surface-muted text-kiwi-muted',
} as const;

export function StatusChip({ status }: { status: ReviewMark['status'] }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 font-bold text-[9px] uppercase tracking-wide ${STATUS_CHIP[status]}`}
    >
      {t(`review.status.${status}`)}
    </span>
  );
}

/** A row in the middle list: two lines of the question, chips, then where it is from. */
export function ItemRow({
  text,
  chips,
  meta,
  active,
  onSelect,
  label,
}: {
  text: string;
  chips?: ReactNode;
  meta: string;
  active: boolean;
  onSelect: () => void;
  label: string;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={active || undefined}
        aria-label={label}
        onClick={onSelect}
        className={`w-full px-3 py-2.5 text-left transition-colors ${
          active
            ? 'bg-kiwi-surface shadow-[inset_3px_0_0] shadow-indigo-600'
            : 'hover:bg-kiwi-surface/70'
        }`}
      >
        <MathText text={text} className="line-clamp-2 font-medium text-[12px] text-kiwi-text" />
        {chips && <div className="mt-1 flex flex-wrap items-center gap-1">{chips}</div>}
        <p className="mt-1 truncate text-[10px] text-kiwi-muted">{meta}</p>
      </button>
    </li>
  );
}

/** The flags a review raised, as the old rose chips. */
export function FlagChips({ mark }: { mark: ReviewMark }) {
  return (
    <>
      {REVIEW_FLAGS.filter((f) => mark.flags[f]).map((f) => (
        <span
          key={f}
          className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-[9px] text-rose-800 dark:bg-rose-400/10 dark:text-rose-300"
        >
          {t(`review.flag.${f}`)}
        </span>
      ))}
    </>
  );
}

/** The old "Reviewer" box in the detail pane: who, stars, flags, notes. */
export function ReviewerBox({
  name,
  email,
  mark,
}: {
  name: string;
  email: string;
  mark: ReviewMark;
}) {
  const flags = REVIEW_FLAGS.filter((f) => mark.flags[f]);
  return (
    <div className="rounded-lg border border-kiwi-border bg-kiwi-surface-muted/80 px-3 py-2.5">
      <p className="font-bold text-[9px] text-kiwi-faint uppercase tracking-widest">
        {t('admin.reviewer')}
      </p>
      <p className="mt-0.5 font-semibold text-kiwi-text text-sm">{name}</p>
      {name !== email && <p className="text-[11px] text-kiwi-muted">{email}</p>}
      {mark.qualityRating !== null ? (
        <p className="mt-1 font-semibold text-[13px] text-amber-600">
          <span className="sr-only">{t('review.stars', { n: mark.qualityRating })}</span>
          <span aria-hidden="true">
            {'★'.repeat(mark.qualityRating)}
            <span className="text-kiwi-faint">{'★'.repeat(5 - mark.qualityRating)}</span>
          </span>
          {mark.difficulty && (
            <span className="ml-2 font-medium text-[11px] text-kiwi-muted">{mark.difficulty}</span>
          )}
        </p>
      ) : (
        <p className="mt-1 text-[11px] text-kiwi-faint">{t('reviewUi.noRating')}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-1">
        {flags.length === 0 ? (
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
            {t('review.looksGood')}
          </span>
        ) : (
          flags.map((f) => (
            <span
              key={f}
              className="rounded-full border border-rose-200 bg-kiwi-surface px-2 py-0.5 font-semibold text-[10px] text-rose-800 dark:border-rose-400/30 dark:text-rose-300"
            >
              {t(`review.flag.${f}`)}
            </span>
          ))
        )}
      </div>
      {mark.notes && (
        <p className="mt-2 whitespace-pre-wrap rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 py-2 text-[12px] text-kiwi-text-2">
          {mark.notes}
        </p>
      )}
    </div>
  );
}
