import type { BlogStatus } from '@kiwiteach/shared';
import { t } from '../../i18n';

/** A post's status as a coloured pill, and dates as the Blog tab shows them. */

const PILL: Record<BlogStatus, string> = {
  draft: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  scheduled: 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200',
  published: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200',
};

export function StatusPill({ status }: { status: BlogStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 font-semibold text-[11px] ${PILL[status]}`}>
      {t(`admin.blog.status.${status}`)}
    </span>
  );
}

export const dateTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
