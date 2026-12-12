import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import {
  Building2,
  ClipboardList,
  GraduationCap,
  Presentation,
  RefreshCw,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { dollars } from '../settings/use-settings';
import { AdminToolbar, Metric, SECONDARY } from './admin-kit';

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
  const tiles: { label: string; value: string; icon: LucideIcon; tone: string }[] = [
    {
      label: t('admin.stat.users'),
      value: o.users.toLocaleString('en-IN'),
      icon: Users,
      tone: TONES[0],
    },
    {
      label: t('admin.stat.teachers'),
      value: o.teachers.toLocaleString('en-IN'),
      icon: Presentation,
      tone: TONES[1],
    },
    {
      label: t('admin.stat.students'),
      value: o.students.toLocaleString('en-IN'),
      icon: GraduationCap,
      tone: TONES[2],
    },
    {
      label: t('admin.stat.schools'),
      value: o.schools.toLocaleString('en-IN'),
      icon: Building2,
      tone: TONES[3],
    },
    {
      label: t('admin.stat.newUsers'),
      value: o.newUsers7d.toLocaleString('en-IN'),
      icon: UserPlus,
      tone: TONES[0],
    },
    {
      label: t('admin.stat.mockAttempts'),
      value: o.mockAttempts7d.toLocaleString('en-IN'),
      icon: ClipboardList,
      tone: TONES[1],
    },
    {
      label: t('admin.stat.aiSpend', { month: o.month }),
      value: dollars(o.aiSpentMicros),
      icon: Sparkles,
      tone: TONES[2],
    },
  ];
  return (
    <div className="grid gap-4">
      <AdminToolbar
        actions={
          <button
            type="button"
            className={SECONDARY}
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            {t('adminUi.refresh')}
          </button>
        }
      >
        <Metric label={t('adminUi.overview.month')} value={o.month} />
      </AdminToolbar>
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className={`flex min-h-[110px] min-w-0 flex-col justify-between rounded-xl border border-kiwi-border border-l-4 bg-kiwi-surface p-4 shadow-sm ${tile.tone}`}
          >
            <span className="flex items-start justify-between gap-2">
              <dt className="font-semibold text-[10px] text-kiwi-muted uppercase tracking-wide">
                {tile.label}
              </dt>
              <tile.icon aria-hidden="true" className="size-[18px] shrink-0 text-kiwi-faint" />
            </span>
            <dd className="font-semibold text-2xl text-kiwi-text tabular-nums tracking-tight">
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The old Knowledge cards' left-border accents. */
const TONES = [
  'border-l-indigo-500',
  'border-l-emerald-500',
  'border-l-amber-500',
  'border-l-rose-500',
] as const;

/** Every mock test: publish or hide it, and make it free or premium. */
export function AdminMockTests() {
  const client = useQueryClient();
  const tests = useQuery({
    queryKey: ['admin-mock-tests'],
    queryFn: ({ signal }) => api(routes.adminMockTests, { signal }),
  });
  const change = useMutation({
    mutationFn: (v: { testId: string; published?: boolean; free?: boolean }) =>
      api(routes.setAdminMockTest, {
        params: { testId: v.testId },
        body: { published: v.published, free: v.free },
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['admin-mock-tests'] }),
  });
  if (tests.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (tests.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(tests.error)}
      </p>
    );
  }
  return (
    <div className="grid gap-3">
      {change.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(change.error)}
        </p>
      )}
      <div className="overflow-x-auto rounded-2xl border border-kiwi-border bg-kiwi-surface">
        <table className="w-full min-w-[34rem] text-sm">
          <thead className="text-kiwi-muted text-xs">
            <tr className="border-kiwi-border border-b text-left">
              <th className="px-4 py-2 font-medium">{t('admin.mock.test')}</th>
              <th className="px-4 py-2 text-right font-medium">{t('admin.mock.questions')}</th>
              <th className="px-4 py-2 text-right font-medium">{t('admin.mock.attempts')}</th>
              <th className="px-4 py-2 font-medium">{t('admin.mock.published')}</th>
              <th className="px-4 py-2 font-medium">{t('admin.mock.free')}</th>
            </tr>
          </thead>
          <tbody>
            {tests.data.tests.map((m) => (
              <tr key={m.id} className="border-kiwi-border border-b last:border-0">
                <td className="px-4 py-2">
                  <span className="block font-medium">{m.title}</span>
                  <span className="text-kiwi-muted text-xs">{m.group}</span>
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{m.questionCount}</td>
                <td className="px-4 py-2 text-right tabular-nums">{m.attempts}</td>
                <td className="px-4 py-2">
                  <input
                    type="checkbox"
                    aria-label={t('admin.mock.publishedFor', { test: m.title })}
                    checked={m.published}
                    disabled={change.isPending}
                    onChange={(e) => change.mutate({ testId: m.id, published: e.target.checked })}
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="checkbox"
                    aria-label={t('admin.mock.freeFor', { test: m.title })}
                    checked={m.free}
                    disabled={change.isPending}
                    onChange={(e) => change.mutate({ testId: m.id, free: e.target.checked })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
