import type { PlanKey, ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { day, rupees } from '../settings/use-billing';
import { AdminSection, Chip, LABEL, ROW_SELECT, SECONDARY, TD, TH, THEAD } from './admin-kit';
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

/** Admin → Subscriptions: the tiers (old two-pane panel), then subscriptions, payments and plan banks. */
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
      <AdminSection title={t('admin.subscriptions')} flush>
        {billing.data?.subscriptions.length === 0 ? (
          <p className="px-4 pb-4 text-kiwi-muted text-sm">{t('admin.noSubscriptions')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{t('adminUi.billing.school')}</th>
                  <th className={TH}>{t('admin.plan')}</th>
                  <th className={TH}>{t('adminUi.billing.interval')}</th>
                  <th className={TH}>{t('admin.status')}</th>
                  <th className={TH}>{t('adminUi.billing.renews')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kiwi-border">
                {billing.data?.subscriptions.map((s) => (
                  <tr key={s.id} className="hover:bg-kiwi-hover">
                    <td className={`${TD} font-semibold`}>{s.schoolName}</td>
                    <td className={TD}>
                      <Chip tone="violet">{s.plan}</Chip>
                    </td>
                    <td className={`${TD} text-[12px] text-kiwi-muted`}>{s.interval}</td>
                    <td className={TD}>
                      <Chip tone={s.status === 'active' ? 'emerald' : 'amber'}>{s.status}</Chip>
                    </td>
                    <td className={`${TD} font-mono text-[12px]`}>
                      {s.renewsAt !== null ? day(s.renewsAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>
      <AdminSection title={t('admin.paymentsList')} flush>
        <p className="px-4 text-[11px] text-kiwi-muted">{t('admin.refundHint')}</p>
        {billing.data?.payments.length === 0 ? (
          <p className="px-4 pb-4 text-kiwi-muted text-sm">{t('admin.noPaymentsList')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{t('adminUi.billing.school')}</th>
                  <th className={TH}>{t('adminUi.billing.date')}</th>
                  <th className={`${TH} text-right`}>{t('adminUi.billing.amount')}</th>
                  <th className={TH}>{t('admin.status')}</th>
                  <th className={TH}>{t('admin.refundNote')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kiwi-border">
                {billing.data?.payments.map((p) => (
                  <PaymentRow key={`${p.id}${p.refundNote ?? ''}`} payment={p} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>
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
    <tr className="hover:bg-kiwi-hover">
      <td className={`${TD} font-semibold`}>{payment.schoolName}</td>
      <td className={`${TD} font-mono text-[12px]`}>{day(payment.createdAt)}</td>
      <td className={`${TD} text-right font-mono tabular-nums`}>
        {money(payment.amountMinor, payment.currency)}
      </td>
      <td className={TD}>
        <Chip tone={payment.status === 'succeeded' ? 'emerald' : 'amber'}>{payment.status}</Chip>
      </td>
      <td className={TD}>
        <form onSubmit={submit} className="flex items-center gap-2">
          <input
            aria-label={t('admin.refundNote')}
            placeholder={t('admin.refundNote')}
            className={`${ROW_SELECT} h-8 min-w-40 flex-1 px-2.5`}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="submit"
            className={`${SECONDARY} h-8`}
            disabled={save.isPending || note.trim() === (payment.refundNote ?? '')}
          >
            {t('admin.saveNote')}
          </button>
        </form>
        {save.error && (
          <span role="alert" className="text-kiwi-danger text-xs">
            {failureText(save.error)}
          </span>
        )}
      </td>
    </tr>
  );
}

function PlanBanks() {
  const banks = usePlanBanks();
  const tiers = usePlanTiers();
  return (
    <AdminSection title={t('admin.planBanks')}>
      <p className="text-[11px] text-kiwi-muted">{t('admin.planBanksHint')}</p>
      {banks.data &&
        tiers.data?.tiers.map((plan) => (
          <PlanBankSet
            key={`${plan.key}${banks.data.plans.find((p) => p.plan === plan.key)?.kbIds.join()}`}
            plan={plan}
            kbIds={banks.data.plans.find((p) => p.plan === plan.key)?.kbIds ?? []}
          />
        ))}
    </AdminSection>
  );
}

function PlanBankSet({ plan, kbIds }: { plan: Tier; kbIds: string[] }) {
  const collections = useCollections();
  const [chosen, setChosen] = useState(new Set(kbIds));
  const save = useSetPlanBanks(plan.key);
  const changed = chosen.size !== kbIds.length || kbIds.some((id) => !chosen.has(id));
  return (
    <fieldset className="grid min-w-0 gap-2 rounded-md border border-kiwi-border bg-kiwi-surface-muted/50 p-3">
      <legend className={`${LABEL} px-1`}>{plan.title}</legend>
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
