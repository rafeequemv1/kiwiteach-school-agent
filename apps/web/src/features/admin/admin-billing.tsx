import type { PlanKey, ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { day, rupees } from '../settings/use-billing';
import { PlanTiers } from './admin-tiers';
import { useCollections } from './use-admin';
import {
  useAdminBilling,
  usePlanBanks,
  useRefundNote,
  useSetPlan,
  useSetPlanBanks,
} from './use-admin-billing';
import { usePlanTiers } from './use-people';

type Tier = { key: string; title: string };

type Payment = ResponseOf<typeof routes.adminBilling>['payments'][number];

const money = (minor: number, currency: string) =>
  currency === 'INR' ? `₹${rupees(minor)}` : `${minor / 100} ${currency}`;

/** Recent subscriptions and payments, refund notes, and the banks each plan includes. */
export function AdminBilling() {
  const billing = useAdminBilling();
  return (
    <div className="grid min-w-0 gap-4">
      <PlanTiers />
      {billing.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(billing.error)}
        </p>
      )}
      <Card title={t('admin.subscriptions')}>
        {billing.data?.subscriptions.length === 0 && (
          <p className="text-kiwi-muted text-sm">{t('admin.noSubscriptions')}</p>
        )}
        <ul className="grid divide-y divide-kiwi-border text-sm">
          {billing.data?.subscriptions.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="min-w-0 truncate font-medium">{s.schoolName}</span>
              <span className="text-kiwi-muted">
                {s.plan} · {s.interval} · {s.status}
                {s.renewsAt !== null && ` · ${day(s.renewsAt)}`}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t('admin.paymentsList')}>
        <p className="text-kiwi-muted text-xs">{t('admin.refundHint')}</p>
        {billing.data?.payments.length === 0 && (
          <p className="text-kiwi-muted text-sm">{t('admin.noPaymentsList')}</p>
        )}
        <ul className="grid divide-y divide-kiwi-border text-sm">
          {billing.data?.payments.map((p) => (
            <PaymentRow key={`${p.id}${p.refundNote ?? ''}`} payment={p} />
          ))}
        </ul>
      </Card>
      <PlanBanks />
    </div>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  const [note, setNote] = useState(payment.refundNote ?? '');
  const save = useRefundNote(payment.id);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length >= 3) save.mutate(note.trim());
  };
  return (
    <li className="grid gap-2 py-2">
      <div className="flex flex-wrap justify-between gap-2">
        <span className="min-w-0 truncate font-medium">{payment.schoolName}</span>
        <span className="text-kiwi-muted tabular-nums">
          {day(payment.createdAt)} · {money(payment.amountMinor, payment.currency)} ·{' '}
          {payment.status}
        </span>
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Field
            label={t('admin.refundNote')}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          disabled={save.isPending || note.trim() === (payment.refundNote ?? '')}
        >
          {t('admin.saveNote')}
        </Button>
        {save.error && (
          <span role="alert" className="text-kiwi-danger text-sm">
            {failureText(save.error)}
          </span>
        )}
      </form>
    </li>
  );
}

function PlanBanks() {
  const banks = usePlanBanks();
  const tiers = usePlanTiers();
  return (
    <Card title={t('admin.planBanks')}>
      <p className="text-kiwi-muted text-xs">{t('admin.planBanksHint')}</p>
      {banks.data &&
        tiers.data?.tiers.map((plan) => (
          <PlanBankSet
            key={`${plan.key}${banks.data.plans.find((p) => p.plan === plan.key)?.kbIds.join()}`}
            plan={plan}
            kbIds={banks.data.plans.find((p) => p.plan === plan.key)?.kbIds ?? []}
          />
        ))}
    </Card>
  );
}

function PlanBankSet({ plan, kbIds }: { plan: Tier; kbIds: string[] }) {
  const collections = useCollections();
  const [chosen, setChosen] = useState(new Set(kbIds));
  const save = useSetPlanBanks(plan.key);
  const changed = chosen.size !== kbIds.length || kbIds.some((id) => !chosen.has(id));
  return (
    <fieldset className="grid min-w-0 gap-2 rounded-lg border border-kiwi-border p-3">
      <legend className="px-1 font-medium text-sm">{plan.title}</legend>
      <div className="grid gap-1 sm:grid-cols-2">
        {collections.data?.collections
          .filter((c) => !c.catalog)
          .map((c) => (
            <label key={c.id} className="flex min-w-0 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={chosen.has(c.id)}
                onChange={(e) =>
                  setChosen((was) => {
                    const next = new Set(was);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    return next;
                  })
                }
              />
              <span className="truncate">{c.name}</span>
            </label>
          ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!changed || save.isPending} onClick={() => save.mutate([...chosen])}>
          {t('admin.saveFor', { plan: plan.title })}
        </Button>
        {save.error && (
          <span role="alert" className="text-kiwi-danger text-sm">
            {failureText(save.error)}
          </span>
        )}
      </div>
    </fieldset>
  );
}

/** In a school's admin controls: set its plan by hand, with a reason. */
export function SchoolPlan({ schoolId, plan }: { schoolId: string; plan: PlanKey }) {
  const [chosen, setChosen] = useState<PlanKey>(plan);
  const [note, setNote] = useState('');
  const tiers = usePlanTiers();
  const save = useSetPlan(schoolId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length >= 3) save.mutate({ plan: chosen, note: note.trim() });
  };
  return (
    <form onSubmit={submit} className="grid gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 font-medium text-sm">
          {t('admin.plan')}
          <select
            value={chosen}
            onChange={(e) => setChosen(e.target.value)}
            className="h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2"
          >
            {(tiers.data?.tiers ?? [{ key: plan, title: plan, active: true }])
              .filter((p) => p.active || p.key === plan)
              .map((p) => (
                <option key={p.key} value={p.key}>
                  {p.title}
                </option>
              ))}
          </select>
        </label>
        <div className="min-w-0 flex-1 basis-56">
          <Field
            label={t('admin.planNote')}
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={save.isPending || note.trim().length < 3}>
          {t('admin.savePlan')}
        </Button>
      </div>
      <p className="text-kiwi-muted text-xs">{t('admin.planHint')}</p>
      {save.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(save.error)}
        </p>
      )}
    </form>
  );
}
