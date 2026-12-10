import type { SchoolSummary } from '@kiwiteach/shared';
import type * as z from 'zod';
import { t } from '../../i18n';

export function SchoolList({ schools }: { schools: z.infer<typeof SchoolSummary>[] }) {
  if (schools.length === 0) {
    return <p className="text-kiwi-text-2">{t('home.noSchools')}</p>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {schools.map((school) => (
        <li
          key={school.id}
          className="grid gap-1 rounded-xl border border-kiwi-border bg-kiwi-surface p-4"
        >
          <span className="font-medium">{school.name}</span>
          <span className="flex items-center justify-between gap-2 text-sm text-kiwi-muted">
            <span className="truncate">{school.slug}</span>
            <span className="rounded-full bg-kiwi-active px-2 py-0.5 text-brand-700 dark:text-white">
              {t(`role.${school.role}`)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
