import type { ReactNode } from 'react';

/**
 * The old app's workspace chrome (features/teacher/components/WorkspaceChrome.tsx):
 * every section is a grey page with a white header bar, then white panels.
 */
export const PAGE = 'flex h-full min-h-0 flex-col bg-kiwi-bg';

/** White bar at the top of a section: title, subtitle, actions on the right, optional toolbar row. */
export function PageHeader({
  title,
  subtitle,
  actions,
  toolbar,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  toolbar?: ReactNode;
}) {
  return (
    <header className="shrink-0 border-kiwi-border border-b bg-kiwi-surface px-4 py-3 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="font-semibold text-kiwi-text text-lg tracking-tight">{title}</h1>
          {subtitle != null && subtitle !== '' && (
            <p className="text-[13px] text-kiwi-muted">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {toolbar && <div className="mt-3 border-kiwi-border border-t pt-3">{toolbar}</div>}
    </header>
  );
}

/** A white card with a small grey capitalised title strip. */
export function Panel({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-md border border-kiwi-border bg-kiwi-surface shadow-sm ${className}`}
    >
      <h2 className="border-kiwi-border border-b bg-kiwi-surface-muted px-3 py-2 font-semibold text-kiwi-muted text-xs uppercase tracking-wide">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Dark primary toolbar button ("New test") and its light sibling ("New folder"). */
export const DARK_BUTTON =
  'inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 font-medium text-[12.5px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200';
export const LIGHT_BUTTON =
  'inline-flex h-8 items-center gap-1.5 rounded-md border border-kiwi-border bg-kiwi-surface px-3 font-medium text-[12.5px] text-kiwi-text hover:bg-kiwi-hover disabled:opacity-50';
