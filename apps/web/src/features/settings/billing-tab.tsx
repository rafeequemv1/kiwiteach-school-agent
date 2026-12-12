import { planIn, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { BillingPlans, priceText } from './billing-plans';
import { SubscriptionCard } from './billing-subscription';
import { Card, SectionHead } from './box';
import { BILLING_PATH } from './upgrade-link';
import { day, rupees, useBilling } from './use-billing';
import { dollars } from './use-settings';

type Me = ResponseOf<typeof routes.me>;
type School = Me['schools'][number];
type Billing = ResponseOf<typeof routes.schoolBilling>;

/** How long the return page keeps asking before it says the payment is late. */
const PATIENCE_MS = 3 * 60_000;

/** Back from Dodo's checkout (?checkout=done): wait for the webhook, never trust the return. */
function useReturnedFromCheckout() {
  const [since] = useState(() =>
    new URLSearchParams(window.location.search).get('checkout') === 'done' ? Date.now() : null,
  );
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (since === null) return;
    const timer = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [since]);
  return { returned: since !== null, late };
}

/** Plan & billing: the plan, usage against its limits, upgrading and payments. */
export function BillingTab({ school }: { school: School | null }) {
  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.billing')} subtitle={t('wsSettings.billingSub')} />
      {school ? (
        <SchoolBilling key={school.id} schoolId={school.id} />
      ) : (
        <p className="rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-3 text-[12px] text-kiwi-muted">
          {t('billing.manageOnly')}
        </p>
      )}
    </div>
  );
}

function SchoolBilling({ schoolId }: { schoolId: string }) {
  const { returned, late } = useReturnedFromCheckout();
  const [waiting, setWaiting] = useState(returned);
  const billing = useBilling(schoolId, waiting && !late);
  const data = billing.data;
  const pending = data?.pending != null;
  useEffect(() => {
    if (data && !data.pending) setWaiting(false);
  }, [data]);
  if (billing.error) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(billing.error)}
      </p>
    );
  }
  if (!data) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  const plan = planIn(data.plans, data.plan.key);
  return (
    <>
      {returned && pending && (
        <p
          role="status"
          className="rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-3 text-sm"
        >
          {t(late ? 'billing.waitingLong' : 'billing.waiting')}
        </p>
      )}
      {returned && !pending && data.plan.source === 'dodo' && (
        <p role="status" className="rounded-xl border border-brand-500 px-4 py-3 text-sm">
          {t('billing.confirmed', { plan: plan.title })}
        </p>
      )}
      <CurrentPlan billing={data} />
      <Usage billing={data} />
      <SubscriptionCard schoolId={schoolId} billing={data} />
      <BillingPlans schoolId={schoolId} billing={data} />
      <Payments billing={data} />
    </>
  );
}

function CurrentPlan({ billing }: { billing: Billing }) {
  const plan = planIn(billing.plans, billing.plan.key);
  const { interval, renewsAt, cancelAtPeriodEnd, source, status } = billing.plan;
  return (
    <Card title={t('billing.current')}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-semibold text-2xl tracking-tight">
          {t('billing.planName', { plan: plan.title })}
        </span>
        <span className="text-kiwi-muted text-sm">{priceText(plan, interval ?? 'monthly')}</span>
      </p>
      {status === 'on_hold' && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {t('billing.onHold', { plan: plan.title })}
        </p>
      )}
      {renewsAt !== null && (
        <p className="text-kiwi-muted text-xs">
          {t(cancelAtPeriodEnd ? 'billing.endsOn' : 'billing.renews', { date: day(renewsAt) })}
        </p>
      )}
      {source === 'operator' && <p className="text-kiwi-muted text-xs">{t('billing.bySupport')}</p>}
    </Card>
  );
}

function Meter({
  label,
  used,
  limit,
  text,
}: {
  label: string;
  used: number;
  limit: number;
  text: string;
}) {
  const share = limit > 0 ? Math.min(1, used / limit) : 1;
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className="text-kiwi-muted tabular-nums">{text}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-kiwi-hover" aria-hidden="true">
        <div
          className={`h-full rounded-full ${used > limit || share > 0.9 ? 'bg-kiwi-danger' : 'bg-brand-500'}`}
          style={{ width: `${share * 100}%` }}
        />
      </div>
    </div>
  );
}

function overLimits(billing: Billing): string[] {
  const { limits } = planIn(billing.plans, billing.plan.key);
  return [
    billing.usage.staff >= limits.staffSeats ? t('billing.overStaff') : '',
    billing.usage.students >= limits.studentSeats ? t('billing.overStudents') : '',
  ].filter(Boolean);
}

function OverWarning({ over }: { over: string[] }) {
  if (!over.length) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-kiwi-danger px-3 py-2 text-kiwi-danger text-sm"
    >
      {t('billing.over', { what: over.join(', ') })}{' '}
      <a href={BILLING_PATH} className="font-medium underline underline-offset-2">
        {t('billing.upgradeLink')}
      </a>
    </p>
  );
}

/** The seat warning alone, for the Team tab. Shows nothing within the plan. */
export function SeatWarning({ schoolId }: { schoolId: string }) {
  const billing = useBilling(schoolId, false);
  return billing.data ? <OverWarning over={overLimits(billing.data)} /> : null;
}

/** Usage against the plan's limits. Full seats stop new people being added (billing/limits.ts). */
export function Usage({ billing }: { billing: Billing }) {
  const { limits } = planIn(billing.plans, billing.plan.key);
  const { staff, students, aiSpentMicros, aiLimitMicros } = billing.usage;
  return (
    <Card title={t('billing.usage')}>
      <OverWarning over={overLimits(billing)} />
      <Meter
        label={t('billing.staff')}
        used={staff}
        limit={limits.staffSeats}
        text={t('billing.of', { used: staff, limit: limits.staffSeats })}
      />
      <Meter
        label={t('billing.students')}
        used={students}
        limit={limits.studentSeats}
        text={t('billing.of', { used: students, limit: limits.studentSeats })}
      />
      <Meter
        label={t('billing.ai')}
        used={aiSpentMicros}
        limit={aiLimitMicros}
        text={t('billing.of', { used: dollars(aiSpentMicros), limit: dollars(aiLimitMicros) })}
      />
    </Card>
  );
}

function Payments({ billing }: { billing: Billing }) {
  return (
    <Card title={t('billing.payments')}>
      {billing.payments.length === 0 ? (
        <p className="text-kiwi-muted text-sm">{t('billing.noPayments')}</p>
      ) : (
        <ul className="grid divide-y divide-kiwi-border text-sm">
          {billing.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{day(p.createdAt)}</span>
              <span className="text-kiwi-muted tabular-nums">
                {p.currency === 'INR'
                  ? `₹${rupees(p.amountMinor)}`
                  : `${p.amountMinor / 100} ${p.currency}`}{' '}
                · {p.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
