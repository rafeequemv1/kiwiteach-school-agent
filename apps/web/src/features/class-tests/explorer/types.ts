import { useState } from 'react';

/**
 * The old app's test explorer (teacher/Test/TestDashboard.tsx), shared by
 * Class Tests and teachers' Online Tests.
 */

/** One test as the explorer shows it. */
export type ExplorerItem = {
  id: string;
  schoolId: string;
  name: string;
  /** Classes it is set for; null when this kind of test has no classes. */
  classIds: string[] | null;
  questionCount: number;
  /** Status column key (a board column) and its words. */
  status: string;
  statusLabel: string;
  /** The date in the date column and on the calendar, Unix seconds. */
  date: number;
};

export type BoardColumn = { key: string; label: string };

export type ViewMode = 'icons' | 'list' | 'kanban' | 'calendar';
export const VIEW_MODES: ViewMode[] = ['icons', 'list', 'kanban', 'calendar'];

/** The chosen view, remembered per screen in this browser. */
export function useViewMode(storageKey: string, fallback: ViewMode = 'list') {
  const key = `kiwi_tests_view_${storageKey}`;
  const [mode, setMode] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved && (VIEW_MODES as string[]).includes(saved)) return saved as ViewMode;
    } catch {
      // Storage blocked: use the default.
    }
    return fallback;
  });
  const choose = (next: ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage blocked: the choice lasts until reload.
    }
  };
  return [mode, choose] as const;
}

/** The old app's filter chips (kiwiTheme.css .kiwi-pill / .kiwi-pill-active). */
export const PILL =
  'border border-kiwi-border bg-kiwi-surface-muted text-kiwi-text hover:bg-kiwi-hover';
export const PILL_ACTIVE =
  'border border-brand-500/40 bg-brand-500/[0.22] text-brand-700 dark:border-indigo-400/45 dark:bg-indigo-400/30 dark:text-white';
export const PILL_WARN =
  'border border-amber-500/35 bg-amber-500/[0.14] text-amber-700 dark:bg-amber-500/[0.16] dark:text-amber-300';

/** The old explorer table grid (WorkspaceChrome.tsx explorerTestRowGridClass). */
export const ROW_GRID =
  'grid grid-cols-[32px_minmax(0,1fr)_minmax(128px,1.15fr)_112px_88px_72px] gap-2';

/** "11/12/26, 2:35 pm" within a day, else "11 Dec 2026", as the old explorer did. */
export function createdLabel(seconds: number): string {
  const d = new Date(seconds * 1000);
  const age = Date.now() - d.getTime();
  if (age >= 0 && age < 86_400_000) {
    return d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  }
  return d.toLocaleDateString(undefined, { dateStyle: 'medium' });
}
