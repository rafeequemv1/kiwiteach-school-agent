import type { PlanFlags, ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { useCreateTier, useDeleteTier, usePlanTiers, useUpdateTier } from './use-people';

type Tier = ResponseOf<typeof routes.adminPlanTiers>['tiers'][number];
type Pricing = Tier['pricing'];

const FLAGS: (keyof PlanFlags)[] = ['onlineExams', 'studentProfiles', 'reports', 'prioritySupport'];
const SELECT = 'h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2';

interface Draft {
  key: string;
  title: string;
  description: string;
  pricing: Pricing;
  monthly: string;
  yearly: string;
  highlight: boolean;
  badge: string;
  buttonText: string;
  features: string;
  ai: string;
  staffSeats: string;
  studentSeats: string;
  flags: PlanFlags;
  productMonthly: string;
  productYearly: string;
  active: boolean;
  sortOrder: string;
}

const rupees = (paise: number | null) => (paise === null ? '' : String(paise / 100));
const paise = (text: string) => (text.trim() === '' ? null : Math.round(Number(text) * 100));
const int = (text: string) => Math.max(0, Math.round(Number(text) || 0));

function draftOf(tier: Tier | null, next: number): Draft {
  return {
    key: tier?.key ?? '',
    title: tier?.title ?? '',
    description: tier?.description ?? '',
    pricing: tier?.pricing ?? 'fixed',
    monthly: rupees(tier?.monthlyPaise ?? null),
    yearly: rupees(tier?.yearlyPaise ?? null),
    highlight: tier?.highlight ?? false,
    badge: tier?.badge ?? '',
    buttonText: tier?.buttonText ?? 'Choose',
    features: tier?.features.map((f) => f.name).join('\n') ?? '',
    ai: String((tier?.limits.aiMonthlyMicros ?? 5_000_000) / 1_000_000),
    staffSeats: String(tier?.limits.staffSeats ?? 5),
    studentSeats: String(tier?.limits.studentSeats ?? 100),
    flags: tier?.flags ?? {
      onlineExams: true,
      studentProfiles: true,
      reports: false,
      prioritySupport: false,
    },
    productMonthly: tier?.productMonthly ?? '',
    productYearly: tier?.productYearly ?? '',
    active: tier?.active ?? true,
    sortOrder: String(tier?.sortOrder ?? next),
  };
}

function bodyOf(d: Draft) {
  return {
    title: d.title.trim(),
    description: d.description.trim(),
    pricing: d.pricing,
    monthlyPaise: paise(d.monthly),
    yearlyPaise: paise(d.yearly),
    highlight: d.highlight,
    badge: d.badge.trim() || null,
    buttonText: d.buttonText.trim() || 'Choose',
    features: d.features
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean),
    aiMonthlyMicros: Math.round(Number(d.ai || 0) * 1_000_000),
    staffSeats: int(d.staffSeats),
    studentSeats: int(d.studentSeats),
    flags: d.flags,
    productMonthly: d.productMonthly.trim() || null,
    productYearly: d.productYearly.trim() || null,
    active: d.active,
    sortOrder: int(d.sortOrder),
  };
}

/** Admin > Subscriptions: the tiers schools can be on, with Dodo product ids. */
export function PlanTiers() {
  const tiers = usePlanTiers();
  const [adding, setAdding] = useState(false);
  const list = tiers.data?.tiers ?? [];
  return (
    <Card title={t('tiers.title')}>
      <p className="text-kiwi-muted text-xs">{t('tiers.hint')}</p>
      {tiers.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(tiers.error)}
        </p>
      )}
      <ul className="grid gap-2">
        {list.map((tier) => (
          <TierRow key={`${tier.key}${JSON.stringify(tier)}`} tier={tier} />
        ))}
      </ul>
      {adding ? (
        <NewTier next={list.length} onDone={() => setAdding(false)} />
      ) : (
        <Button className="justify-self-start" onClick={() => setAdding(true)}>
          {t('tiers.add')}
        </Button>
      )}
    </Card>
  );
}

function TierRow({ tier }: { tier: Tier }) {
  const [open, setOpen] = useState(false);
  const update = useUpdateTier(tier.key);
  const remove = useDeleteTier(tier.key);
  return (
    <li className="rounded-lg border border-kiwi-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm"
      >
        <span className="font-medium">
          {tier.title} <code className="text-kiwi-muted text-xs">{tier.key}</code>
        </span>
        <span className="text-kiwi-muted text-xs">
          {t('tiers.row', { schools: tier.schools })}
          {!tier.active && ` · ${t('tiers.retired')}`}
        </span>
      </button>
      {open && (
        <TierForm
          draft={draftOf(tier, 0)}
          pending={update.isPending}
          error={update.error ?? remove.error}
          onSave={(d) => update.mutate(bodyOf(d))}
        >
          <QuietButton
            className="text-kiwi-danger"
            disabled={remove.isPending || tier.schools > 0}
            title={tier.schools > 0 ? t('tiers.inUse') : undefined}
            onClick={() => {
              if (window.confirm(t('tiers.deleteConfirm', { title: tier.title }))) remove.mutate();
            }}
          >
            {t('tiers.delete')}
          </QuietButton>
        </TierForm>
      )}
    </li>
  );
}

function NewTier({ next, onDone }: { next: number; onDone: () => void }) {
  const create = useCreateTier();
  return (
    <div className="rounded-lg border border-kiwi-border">
      <TierForm
        draft={draftOf(null, next)}
        isNew
        pending={create.isPending}
        error={create.error}
        onSave={(d) => create.mutate({ key: d.key.trim(), ...bodyOf(d) }, { onSuccess: onDone })}
      >
        <QuietButton onClick={onDone}>{t('common.cancel')}</QuietButton>
      </TierForm>
    </div>
  );
}

function TierForm({
  draft,
  isNew = false,
  pending,
  error,
  onSave,
  children,
}: {
  draft: Draft;
  isNew?: boolean;
  pending: boolean;
  error: unknown;
  onSave: (d: Draft) => void;
  children: ReactNode;
}) {
  const [d, setD] = useState(draft);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((was) => ({ ...was, [key]: value }));
  const text = (key: keyof Draft, label: string, extra: Record<string, unknown> = {}) => (
    <Field
      label={label}
      value={String(d[key])}
      onChange={(e) => set(key, e.target.value as never)}
      {...extra}
    />
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(d);
  };
  return (
    <form onSubmit={submit} className="grid gap-3 border-kiwi-border border-t p-3 text-sm">
      <div className="grid gap-2 sm:grid-cols-3">
        {isNew && text('key', t('tiers.key'), { pattern: '[a-z0-9_]{2,40}', required: true })}
        {text('title', t('tiers.name'), { maxLength: 60, required: true })}
        <label className="grid gap-1 font-medium">
          {t('tiers.pricing')}
          <select
            value={d.pricing}
            onChange={(e) => set('pricing', e.target.value as Pricing)}
            className={SELECT}
          >
            <option value="free">{t('tiers.free')}</option>
            <option value="fixed">{t('tiers.fixed')}</option>
            <option value="custom">{t('tiers.custom')}</option>
          </select>
        </label>
        {d.pricing === 'fixed' && text('monthly', t('tiers.monthly'), { type: 'number', min: 0 })}
        {d.pricing === 'fixed' && text('yearly', t('tiers.yearly'), { type: 'number', min: 0 })}
        {text('ai', t('tiers.ai'), { type: 'number', min: 0, step: '0.01' })}
        {text('staffSeats', t('tiers.staff'), { type: 'number', min: 0 })}
        {text('studentSeats', t('tiers.students'), { type: 'number', min: 0 })}
        {text('badge', t('tiers.badge'), { maxLength: 30 })}
        {text('buttonText', t('tiers.button'), { maxLength: 40 })}
        {text('sortOrder', t('tiers.order'), { type: 'number', min: 0 })}
        {text('productMonthly', t('tiers.productMonthly'), { maxLength: 64 })}
        {text('productYearly', t('tiers.productYearly'), { maxLength: 64 })}
      </div>
      {text('description', t('tiers.description'), { maxLength: 300 })}
      <label className="grid gap-1 font-medium">
        {t('tiers.features')}
        <textarea
          rows={4}
          value={d.features}
          onChange={(e) => set('features', e.target.value)}
          className="rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 py-2 font-normal"
        />
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {FLAGS.map((flag) => (
          <label key={flag} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={d.flags[flag]}
              onChange={(e) => set('flags', { ...d.flags, [flag]: e.target.checked })}
            />
            {t(`tiers.flag.${flag}`)}
          </label>
        ))}
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={d.highlight}
            onChange={(e) => set('highlight', e.target.checked)}
          />
          {t('tiers.highlight')}
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={d.active}
            onChange={(e) => set('active', e.target.checked)}
          />
          {t('tiers.active')}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {t(isNew ? 'tiers.create' : 'tiers.save')}
        </Button>
        {children}
      </div>
      {error ? (
        <p role="alert" className="text-kiwi-danger">
          {failureText(error)}
        </p>
      ) : null}
    </form>
  );
}
