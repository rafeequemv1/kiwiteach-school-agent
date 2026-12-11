import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { rupees } from './money';
import { PayoutPanel } from './payout-panel';
import { useAdminReviewers } from './use-review-admin';

type Reviewer = ResponseOf<typeof routes.adminReviewers>['reviewers'][number];

const seconds = (ms: number | null) => (ms === null ? '—' : `${Math.round(ms / 1000)} s`);

/** For KiwiTeach operators: each reviewer's work and pay, and recording payments. */
export function ReviewerPay() {
  const reviewers = useAdminReviewers();
  const [selected, setSelected] = useState<string | null>(null);
  if (reviewers.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (reviewers.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => reviewers.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const list = reviewers.data.reviewers;
  const totalDue = list.reduce((sum, r) => sum + r.dueRupees, 0);
  const current = list.find((r) => r.id === selected) ?? null;
  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="font-semibold text-xl tracking-tight">{t('admin.pay.title')}</h1>
        <p className="text-kiwi-muted text-sm">
          {t('admin.pay.totalDue', { amount: rupees(totalDue) })}
        </p>
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('admin.pay.none')}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-kiwi-border bg-kiwi-surface">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-kiwi-border border-b text-kiwi-muted text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">{t('admin.reviewer')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.reviews')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.open')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.flagged')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.rating')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.time')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.earned')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.paid')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.pay.due')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <Row
                  key={r.id}
                  reviewer={r}
                  selected={r.id === selected}
                  onSelect={() => setSelected(r.id === selected ? null : r.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {current && <PayoutPanel key={current.id} reviewer={current} />}
    </div>
  );
}

function Row({
  reviewer: r,
  selected,
  onSelect,
}: {
  reviewer: Reviewer;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <tr
      className={`border-kiwi-border border-b last:border-b-0 ${selected ? 'bg-kiwi-hover' : ''}`}
    >
      <td className="px-3 py-2">
        <button
          type="button"
          aria-expanded={selected}
          onClick={onSelect}
          className="grid text-left hover:underline"
        >
          <span className="font-medium">{r.name ?? r.email}</span>
          {r.name && <span className="text-kiwi-muted text-xs">{r.email}</span>}
        </button>
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{r.reviewCount}</td>
      <td className="px-3 py-2 text-right tabular-nums">{r.openCount}</td>
      <td className="px-3 py-2 text-right tabular-nums">{r.flaggedCount}</td>
      <td className="px-3 py-2 text-right tabular-nums">
        {r.avgRating === null ? '—' : r.avgRating.toFixed(1)}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{seconds(r.avgDurationMs)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{rupees(r.earnedRupees)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{rupees(r.paidRupees)}</td>
      <td
        className={`px-3 py-2 text-right font-medium tabular-nums ${r.dueRupees > 0 ? 'text-amber-700 dark:text-amber-400' : ''}`}
      >
        {rupees(r.dueRupees)}
      </td>
    </tr>
  );
}
