import {
  type BillingInterval,
  type Plan,
  type PlanKey,
  pricePaise,
  type ResponseOf,
  type routes,
  SUPPORT_EMAIL,
} from '@kiwiteach/shared';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { Card } from './box';
import { rupees, useCheckout } from './use-billing';
import { dollars } from './use-settings';

type Billing = ResponseOf<typeof routes.schoolBilling>;

export function priceText(plan: Plan, interval: BillingInterval): string {
  if (plan.pricing === 'free') return t('billing.free');
  const paise = pricePaise(plan, interval);
  if (paise === null) return t('billing.custom');
  const amount = rupees(paise);
  return t(interval === 'monthly' ? 'billing.perMonth' : 'billing.perYear', { amount });
}

/** The plans side by side, as on the pricing page, each with Upgrade when it can be bought. */
export function BillingPlans({ schoolId, billing }: { schoolId: string; billing: Billing }) {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const checkout = useCheckout(schoolId);
  const canBuy = (plan: PlanKey) =>
    billing.purchasable.some((p) => p.plan === plan && p.interval === interval);
  return (
    <Card title={t('billing.plans')}>
      <fieldset className="flex flex-wrap items-center gap-1 text-[12px]">
        <legend className="sr-only">{t('billing.interval')}</legend>
        {(['monthly', 'yearly'] as const).map((value) => (
          <label
            key={value}
            className={`cursor-pointer rounded-md border px-2.5 py-1 font-medium ${
              interval === value
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                : 'border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'
            }`}
          >
            <input
              type="radio"
              name="billing-interval"
              className="sr-only"
              checked={interval === value}
              onChange={() => setInterval(value)}
            />
            {t(value === 'monthly' ? 'billing.monthly' : 'billing.yearly')}
          </label>
        ))}
      </fieldset>
      <ul className="grid gap-3 md:grid-cols-3">
        {billing.plans.map((plan) => {
          const current = plan.key === billing.plan.key;
          return (
            <li
              key={plan.key}
              className={`flex min-w-0 flex-col gap-2 rounded-xl border p-3 ${
                plan.highlight ? 'border-brand-500' : 'border-kiwi-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-kiwi-text text-sm">{plan.title}</span>
                {plan.badge && (
                  <span className="rounded bg-kiwi-hover px-1.5 py-0.5 font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
                    {plan.badge}
                  </span>
                )}
              </div>
              <span className="font-semibold text-lg tabular-nums">
                {priceText(plan, interval)}
              </span>
              <p className="text-[12px] text-kiwi-muted">{plan.description}</p>
              <p className="text-[11px] text-kiwi-muted">
                {t('billing.limits', {
                  staff: plan.limits.staffSeats,
                  students: plan.limits.studentSeats,
                  ai: dollars(plan.limits.aiMonthlyMicros),
                })}
              </p>
              <ul className="grid gap-1 text-[12px]">
                {plan.features.map((f) => (
                  <li key={f.name} className="flex gap-1.5">
                    <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-brand-500" />
                    <span>{f.name}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-1">
                {current ? (
                  <span className={`${LIGHT_BUTTON} pointer-events-none`}>
                    {t('billing.yours')}
                  </span>
                ) : canBuy(plan.key) ? (
                  <button
                    type="button"
                    className={DARK_BUTTON}
                    disabled={checkout.isPending}
                    onClick={() => checkout.mutate({ plan: plan.key, interval })}
                  >
                    {t(checkout.isPending ? 'billing.redirecting' : 'billing.upgrade', {
                      plan: plan.title,
                    })}
                  </button>
                ) : plan.pricing === 'custom' ? (
                  <a className={LIGHT_BUTTON} href={`mailto:${SUPPORT_EMAIL}`}>
                    {t('billing.contact')}
                  </a>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {checkout.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(checkout.error)}
        </p>
      )}
      {!billing.checkoutEnabled && (
        <p className="text-[12px] text-kiwi-muted">{t('billing.paymentOff')}</p>
      )}
      {billing.checkoutEnabled && billing.plan.source === 'dodo' && (
        <p className="text-[12px] text-kiwi-muted">{t('billing.subscribed')}</p>
      )}
    </Card>
  );
}
