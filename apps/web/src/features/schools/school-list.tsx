import type { SchoolSummary } from '@kiwiteach/shared';
import type * as z from 'zod';
import { t } from '../../i18n';

/** "Your schools": the old Organizations list, a coloured dot, the name, and a class count. */
export function SchoolList({
  schools,
  classCounts,
}: {
  schools: z.infer<typeof SchoolSummary>[];
  classCounts: Map<string, number>;
}) {
  if (schools.length === 0) {
    return <p className="px-4 pt-4 text-kiwi-muted text-sm">{t('ws.overview.noSchools')}</p>;
  }
  return (
    <ul aria-label={t('home.schools')} className="divide-y divide-kiwi-border">
      {schools.map((school) => {
        const count = classCounts.get(school.id) ?? 0;
        return (
          <li key={school.id} className="flex items-start gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-500 ring-2 ring-kiwi-surface"
              style={school.brandColor ? { backgroundColor: school.brandColor } : undefined}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-kiwi-text">{school.name}</p>
              <p className="truncate text-[12px] text-kiwi-muted">
                {t(count === 1 ? 'ws.overview.classCount.one' : 'ws.overview.classCount.other', {
                  count,
                })}
                {' · '}
                {school.slug}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-kiwi-border bg-kiwi-surface-muted px-2 py-0.5 font-medium text-[11px] text-kiwi-text-2">
              {t(`role.${school.role}`)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
