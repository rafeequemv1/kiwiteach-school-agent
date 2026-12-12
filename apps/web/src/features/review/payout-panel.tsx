import type { ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { failureText } from './errors';
import { rupees } from './money';
import { usePayouts, useRecordPayout } from './use-review-admin';

type Reviewer = ResponseOf<typeof routes.adminReviewers>['reviewers'][number];

const BOX = 'h-9 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm text-kiwi-text';
const todayInIndia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

/** One reviewer's payments, and recording a new one once the money has been sent. */
export function PayoutPanel({ reviewer }: { reviewer: Reviewer }) {
  const payouts = usePayouts(reviewer.id);
  const record = useRecordPayout(reviewer.id);
  const [amount, setAmount] = useState(reviewer.dueRupees > 0 ? String(reviewer.dueRupees) : '');
  const [paidOn, setPaidOn] = useState(todayInIndia);
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0 && confirmed;
  const name = reviewer.name ?? reviewer.email;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    record.mutate(
      { amountRupees: value, paidOn, note, confirm: true },
      {
        onSuccess: () => {
          setAmount('');
          setNote('');
          setConfirmed(false);
        },
      },
    );
  }

  return (
    <section
      aria-label={t('admin.pay.panel', { name })}
      className="grid gap-5 rounded-xl border border-amber-100 bg-amber-50/60 p-4 sm:p-5 md:grid-cols-2 dark:border-amber-400/20 dark:bg-amber-400/5"
    >
      <form onSubmit={save} className="grid content-start gap-3">
        <h2 className="font-bold text-[10px] text-amber-800 uppercase tracking-wide dark:text-amber-300">
          {t('admin.pay.record', { name })}
        </h2>
        <p className="text-kiwi-muted text-sm">
          {t('admin.pay.dueNow', { amount: rupees(reviewer.dueRupees) })}
        </p>
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('admin.pay.amount')}
            <input
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
              className={`${BOX} w-32`}
            />
          </label>
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('admin.pay.paidOn')}
            <input
              type="date"
              value={paidOn}
              max={todayInIndia()}
              onChange={(e) => setPaidOn(e.target.value)}
              className={BOX}
            />
          </label>
        </div>
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('admin.pay.note')}
          <input
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            className={BOX}
          />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          {t('admin.pay.confirm', { amount: rupees(value || 0), name })}
        </label>
        <Button type="submit" className="justify-self-start" disabled={!valid || record.isPending}>
          {record.isPending ? t('review.saving') : t('admin.pay.save')}
        </Button>
        {record.error && (
          <p role="alert" className="text-rose-600 text-sm">
            {failureText(record.error)}
          </p>
        )}
      </form>
      <div className="grid content-start gap-2">
        <h2 className="font-bold text-[10px] text-amber-800 uppercase tracking-wide dark:text-amber-300">
          {t('admin.pay.history')}
        </h2>
        {payouts.data?.payouts.length === 0 && (
          <p className="text-kiwi-muted text-sm">{t('admin.pay.noPayments')}</p>
        )}
        <ul className="grid gap-1">
          {payouts.data?.payouts.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-baseline gap-x-3 border-kiwi-border border-b py-1.5 text-sm last:border-b-0"
            >
              <span className="font-medium tabular-nums">{rupees(p.amountRupees)}</span>
              <span className="text-kiwi-muted">{day(p.paidAt)}</span>
              {p.note && <span className="text-kiwi-text-2">{p.note}</span>}
              {p.paidBy && (
                <span className="ml-auto text-kiwi-muted text-xs">
                  {t('admin.pay.by', { name: p.paidBy })}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
