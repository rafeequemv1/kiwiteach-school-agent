import type { SchoolSummary } from '@kiwiteach/shared';
import type * as z from 'zod';
import { t } from '../../i18n';

export function SchoolList({ schools }: { schools: z.infer<typeof SchoolSummary>[] }) {
  if (schools.length === 0) {
    return <p className="text-stone-700 dark:text-stone-300">{t('home.noSchools')}</p>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {schools.map((school) => (
        <li
          key={school.id}
          className="grid gap-1 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
        >
          <span className="font-medium">{school.name}</span>
          <span className="flex items-center justify-between gap-2 text-sm text-stone-600 dark:text-stone-400">
            <span className="truncate">{school.slug}</span>
            <span className="rounded-full bg-kiwi-100 px-2 py-0.5 text-kiwi-800 dark:bg-kiwi-800/40 dark:text-kiwi-100">
              {t(`role.${school.role}`)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
