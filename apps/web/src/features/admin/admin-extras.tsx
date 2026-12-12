import { routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { dollars } from '../settings/use-settings';

/** Platform totals at a glance. */
export function AdminOverview() {
  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: ({ signal }) => api(routes.adminOverview, { signal }),
  });
  if (overview.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (overview.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(overview.error)}
      </p>
    );
  }
  const o = overview.data;
  const tiles = [
    { label: t('admin.stat.users'), value: o.users.toLocaleString('en-IN') },
    { label: t('admin.stat.teachers'), value: o.teachers.toLocaleString('en-IN') },
    { label: t('admin.stat.students'), value: o.students.toLocaleString('en-IN') },
    { label: t('admin.stat.schools'), value: o.schools.toLocaleString('en-IN') },
    { label: t('admin.stat.newUsers'), value: o.newUsers7d.toLocaleString('en-IN') },
    { label: t('admin.stat.mockAttempts'), value: o.mockAttempts7d.toLocaleString('en-IN') },
    { label: t('admin.stat.aiSpend', { month: o.month }), value: dollars(o.aiSpentMicros) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="grid min-w-0 gap-1 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4"
        >
          <dt className="text-kiwi-muted text-xs">{tile.label}</dt>
          <dd className="font-semibold text-2xl tabular-nums tracking-tight">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
