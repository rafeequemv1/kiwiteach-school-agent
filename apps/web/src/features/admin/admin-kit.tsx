import type { LucideIcon } from 'lucide-react';
import { type InputHTMLAttributes, type ReactNode, useId, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';

/**
 * The old admin's building blocks (compact zinc panels, tiny uppercase
 * labels, rounded-xl inputs, icon actions), drawn with this app's tokens so
 * they follow light and dark mode.
 */

/** A white panel with a hairline border. */
export const PANEL = 'min-w-0 rounded-xl border border-kiwi-border bg-kiwi-surface';
/** The old admin's small uppercase label. */
export const LABEL = 'font-semibold text-[10px] text-kiwi-muted uppercase tracking-widest';
/** Search boxes and filters in an admin toolbar. */
export const INPUT =
  'h-10 w-full min-w-0 rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 font-medium text-kiwi-text text-xs outline-none placeholder:text-kiwi-faint focus:border-kiwi-border-strong';
/** A compact select inside a row. */
export const ROW_SELECT =
  'h-8 min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface-muted px-2 font-medium text-[11px] outline-none disabled:opacity-60';
/** The old dark primary action ("Create role", "New exam paper"). */
export const PRIMARY =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 font-semibold text-[11px] text-white uppercase tracking-wide shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200';
/** The old light secondary action ("Refresh"). */
export const SECONDARY =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 font-semibold text-[11px] text-kiwi-text-2 uppercase tracking-wide hover:bg-kiwi-hover disabled:opacity-50';
/** A square icon button (edit, delete, expand). */
export const ICON_BUTTON =
  'grid size-8 shrink-0 place-items-center rounded-md border border-kiwi-border bg-kiwi-surface text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text disabled:opacity-50';
export const ICON_DANGER = `${ICON_BUTTON} hover:border-rose-300 hover:text-rose-600`;
/** Table header cells, as the old admin tables. */
export const TH =
  'px-4 py-3 text-left font-semibold text-[11px] text-kiwi-muted uppercase tracking-wide';
export const THEAD = 'border-kiwi-border border-b bg-kiwi-surface-muted';
export const TD = 'px-4 py-3 align-top';

/** The strip above a page: metrics or a note on the left, actions on the right. */
export function AdminToolbar({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-4">{children}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A title and one line under it, for the left of a toolbar. */
export function ToolbarTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <h2 className="font-semibold text-kiwi-text text-sm">{title}</h2>
      {hint && <p className="text-[11px] text-kiwi-muted">{hint}</p>}
    </div>
  );
}

/** A small label over a value, as the old Knowledge page's metric strip. */
export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="mb-0.5 font-medium text-[9px] text-kiwi-muted uppercase tracking-wide">
        {label}
      </span>
      <span className="font-semibold text-kiwi-text text-xs leading-none tabular-nums">
        {value}
      </span>
    </div>
  );
}

/** A section card with a small uppercase heading. */
export function AdminSection({
  title,
  actions,
  children,
  flush = false,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  /** Content runs to the edges (a table); only the heading is padded. */
  flush?: boolean;
}) {
  return (
    <section
      className={`${PANEL} grid content-start gap-3 overflow-hidden ${flush ? 'pt-4' : 'p-4'}`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 ${flush ? 'px-4' : ''}`}>
        <h2 className={LABEL}>{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Nothing to show: a dashed box with an icon, as the old empty states. */
export function EmptyState({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-kiwi-border border-dashed bg-kiwi-surface-muted/50 px-4 py-12 text-center">
      {Icon && <Icon aria-hidden="true" className="size-9 text-kiwi-faint" />}
      <p className="font-semibold text-[11px] text-kiwi-muted uppercase tracking-wide">
        {children}
      </p>
    </div>
  );
}

/** Loading text in the old style (small, uppercase, centred). */
export function AdminLoading({ children }: { children: ReactNode }) {
  return (
    <p className="py-12 text-center font-medium text-kiwi-faint text-xs uppercase tracking-wide">
      {children}
    </p>
  );
}

/** A small status chip. */
export function Chip({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'violet' | 'teal' | 'amber' | 'rose' | 'emerald';
  children: ReactNode;
}) {
  const tones = {
    neutral: 'border-kiwi-border bg-kiwi-surface-muted text-kiwi-muted',
    violet:
      'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/30 dark:bg-violet-400/10 dark:text-violet-300',
    teal: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-teal-300',
    amber:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300',
    rose: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300',
    emerald:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-bold text-[9px] uppercase tracking-wider ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** The old segmented tab bar (General · Permissions · Members). */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 rounded-xl bg-kiwi-surface-muted p-1"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className="flex-1 rounded-lg px-2 py-2 font-bold text-[10px] text-kiwi-muted uppercase tracking-widest transition-colors hover:text-kiwi-text aria-selected:bg-kiwi-surface aria-selected:text-violet-700 aria-selected:shadow-sm dark:aria-selected:text-violet-300"
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** A checkbox drawn as the old green on/off switch. */
export function Switch(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <input
      type="checkbox"
      {...props}
      className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-300 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-emerald-500 checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-default disabled:opacity-50 dark:bg-zinc-600"
    />
  );
}

/**
 * The old two-step delete: say what is lost, then type the item's exact name
 * to enable "Delete permanently". For admin deletes that remove data.
 */
export function ConfirmDelete({
  name,
  kind,
  warning,
  busy = false,
  error,
  onConfirm,
  onClose,
}: {
  /** What must be typed, shown in the title. */
  name: string;
  /** "knowledge base", "role" … for the sentences. */
  kind: string;
  /** What else goes with it (shown on the first step). */
  warning?: ReactNode;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState('');
  const titleId = useId();
  const inputId = useId();
  const matches = typed.trim() === name.trim();
  const cancel =
    'flex-1 rounded-xl border border-kiwi-border py-3 font-medium text-kiwi-text-2 text-xs hover:bg-kiwi-hover';
  return (
    <Dialog onClose={onClose} role="alertdialog" labelledBy={titleId} closeOnBackdrop={!busy}>
      <div className="grid w-full max-w-md gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-xl">
        {step === 1 ? (
          <>
            <h2 id={titleId} className="font-semibold text-lg tracking-tight">
              {t('adminUi.confirm.title', { name })}
            </h2>
            {warning && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 text-xs dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                {warning}
              </div>
            )}
            <p className="text-kiwi-text-2 text-sm leading-relaxed">
              {t('adminUi.confirm.body', { kind })}
            </p>
            <p className="mb-3 font-medium text-kiwi-muted text-xs">{t('adminUi.confirm.next')}</p>
            <div className="flex gap-3">
              <button type="button" className={cancel} onClick={onClose}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 rounded-xl bg-rose-600 py-3 font-semibold text-white text-xs shadow-sm hover:bg-rose-700"
              >
                {t('adminUi.confirm.continue')}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id={titleId} className="font-semibold text-lg tracking-tight">
              {t('adminUi.confirm.step2')}
            </h2>
            <label htmlFor={inputId} className="text-kiwi-text-2 text-sm">
              {t('adminUi.confirm.typeBefore', { kind })}{' '}
              <span className="rounded bg-kiwi-surface-muted px-1.5 py-0.5 font-mono font-semibold text-kiwi-text text-xs">
                {name}
              </span>{' '}
              {t('adminUi.confirm.typeAfter')}
            </label>
            <input
              id={inputId}
              type="text"
              value={typed}
              autoComplete="off"
              placeholder={name}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                // Never submits a form around the dialog; Enter deletes once the name matches.
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (matches && !busy) onConfirm();
              }}
              className="mb-3 w-full rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-3 font-medium text-sm outline-none focus:border-rose-400 focus:ring-1 focus:ring-rose-400"
            />
            {error && (
              <p role="alert" className="text-kiwi-danger text-sm">
                {error}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                className={cancel}
                onClick={() => {
                  setTyped('');
                  setStep(1);
                }}
              >
                {t('adminUi.confirm.back')}
              </button>
              <button
                type="button"
                disabled={busy || !matches}
                onClick={onConfirm}
                className="flex-1 rounded-xl bg-zinc-900 py-3 font-semibold text-white text-xs shadow-sm hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-zinc-900"
              >
                {busy ? t('adminUi.confirm.deleting') : t('adminUi.confirm.delete')}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
