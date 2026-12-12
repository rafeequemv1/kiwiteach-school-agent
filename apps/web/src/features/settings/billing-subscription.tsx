import { type BillingInterval, planIn, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { Card } from './box';
import { useSubscriptionChange } from './use-billing';

type Billing = ResponseOf<typeof routes.schoolBilling>;

const BUTTON =
  'inline-flex h-9 items-center rounded-md border border-kiwi-border bg-kiwi-surface px-3 font-medium text-kiwi-text text-xs shadow-sm hover:bg-kiwi-hover disabled:opacity-60';

/**
 * A school paying through Dodo: cancel at the end of the paid period (or undo
 * that) and switch plan, in the app. Dodo's webhook then changes the plan.
 */
export function SubscriptionCard({ schoolId, billing }: { schoolId: string; billing: Billing }) {
  const change = useSubscriptionChange(schoolId);
  const current = planIn(billing.plans, billing.plan.key);
  const options = billing.plans
    .filter((p) => p.pricing === 'fixed')
    .flatMap((p) =>
      (['monthly', 'yearly'] as BillingInterval[])
        .filter((i) => !(p.key === current.key && i === billing.plan.interval))
        .map((interval) => ({ plan: p.key, title: p.title, interval })),
    );
  const [picked, setPicked] = useState(0);
  const [requested, setRequested] = useState(false);
  if (!billing.checkoutEnabled || billing.plan.source !== 'dodo') return null;
  const option = options[picked];
  const cancelling = billing.plan.cancelAtPeriodEnd;
  return (
    <Card title={t('billing.subscription')}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={BUTTON}
          disabled={change.isPending}
          onClick={() => change.mutate({ action: cancelling ? 'resume' : 'cancel' })}
        >
          {t(cancelling ? 'billing.resume' : 'billing.cancelAtEnd')}
        </button>
      </div>
      {options.length > 0 && option && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="grid gap-1 text-sm">
            <span className="sr-only">{t('billing.changeTo')}</span>
            <select
              className={`${SELECT} h-9`}
              value={picked}
              onChange={(e) => setPicked(Number(e.target.value))}
            >
              {options.map((o, i) => (
                <option key={`${o.plan}-${o.interval}`} value={i}>
                  {o.title} · {t(o.interval === 'monthly' ? 'billing.monthly' : 'billing.yearly')}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={BUTTON}
            disabled={change.isPending}
            onClick={() =>
              change.mutate(
                { action: 'change', plan: option.plan, interval: option.interval },
                { onSuccess: () => setRequested(true) },
              )
            }
          >
            {t('billing.changePlan')}
          </button>
        </div>
      )}
      {requested && <p className="text-kiwi-muted text-xs">{t('billing.changeRequested')}</p>}
      <p className="text-kiwi-muted text-xs">{t('billing.subscriptionHint')}</p>
      {change.error ? (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(change.error)}
        </p>
      ) : null}
    </Card>
  );
}
