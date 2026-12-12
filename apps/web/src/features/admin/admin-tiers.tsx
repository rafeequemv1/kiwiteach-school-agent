import type { PlanFlags, ResponseOf, routes } from '@kiwiteach/shared';
import { Plus, RefreshCw } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { Field } from '../../ui';
import { failureText } from '../review/errors';
import {
  AdminLoading,
  AdminToolbar,
  Chip,
  ConfirmDelete,
  LABEL,
  PANEL,
  PRIMARY,
  SECONDARY,
  ToolbarTitle,
} from './admin-kit';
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

/** Admin > Subscriptions, as the old tiers panel: the tier list on the left, the editor on the right. */
export function PlanTiers() {
  const tiers = usePlanTiers();
  const [chosen, setChosen] = useState<string | 'new' | null>(null);
  const list = tiers.data?.tiers ?? [];
  const tier = chosen === 'new' ? null : (list.find((x) => x.key === chosen) ?? list[0] ?? null);
  return (
    <div className="grid min-w-0 gap-4">
      <AdminToolbar
        actions={
          <button
            type="button"
            className={SECONDARY}
            disabled={tiers.isFetching}
            onClick={() => void tiers.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            {t('adminUi.refresh')}
          </button>
        }
      >
        <ToolbarTitle title={t('tiers.title')} hint={t('tiers.hint')} />
      </AdminToolbar>
      {tiers.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(tiers.error)}
        </p>
      )}
      {tiers.isPending && <AdminLoading>{t('adminUi.tiers.loading')}</AdminLoading>}
      {tiers.data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className={`${PANEL} grid content-start gap-2 p-3`}>
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL}>{t('adminUi.tiers.list')}</span>
              <button
                type="button"
                className={`${PRIMARY} h-8`}
                aria-pressed={chosen === 'new'}
                onClick={() => setChosen('new')}
              >
                <Plus aria-hidden="true" className="size-3.5" />
                {t('tiers.add')}
              </button>
            </div>
            {list.map((x) => (
              <TierItem
                key={x.key}
                tier={x}
                active={chosen !== 'new' && tier?.key === x.key}
                onSelect={() => setChosen(x.key)}
              />
            ))}
          </div>
          <div className={`${PANEL} p-4`}>
            <div className="mb-3">
              <div className={LABEL}>
                {t(chosen === 'new' ? 'adminUi.tiers.new' : 'adminUi.tiers.edit')}
              </div>
              <div className="mt-1 font-semibold text-kiwi-text text-xs">
                {chosen === 'new' ? '—' : (tier?.key ?? t('adminUi.tiers.none'))}
              </div>
            </div>
            {chosen === 'new' ? (
              <NewTier next={list.length} onDone={() => setChosen(null)} />
            ) : (
              tier && <TierEditor key={`${tier.key}${JSON.stringify(tier)}`} tier={tier} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TierItem({
  tier,
  active,
  onSelect,
}: {
  tier: Tier;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active || undefined}
      onClick={onSelect}
      className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
        active
          ? 'border-indigo-200 bg-indigo-50 dark:border-indigo-400/40 dark:bg-indigo-400/10'
          : 'border-kiwi-border bg-kiwi-surface hover:bg-kiwi-hover'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="grid min-w-0">
          <span className="truncate font-semibold text-kiwi-text text-xs">{tier.title}</span>
          <span className="truncate font-medium text-[10px] text-kiwi-muted">
            {tier.key} · {t('tiers.row', { schools: tier.schools })}
          </span>
        </span>
        <span className="shrink-0 rounded-md bg-kiwi-surface-muted px-2 py-1 font-bold text-[9px] text-kiwi-muted uppercase tracking-wider">
          {tier.sortOrder}
        </span>
      </span>
      <span className="mt-2 flex flex-wrap gap-1.5">
        {!tier.active && <Chip tone="amber">{t('tiers.retired')}</Chip>}
        {FLAGS.filter((f) => tier.flags[f]).map((f) => (
          <Chip key={f} tone="violet">
            {t(`tiers.flag.${f}`)}
          </Chip>
        ))}
      </span>
    </button>
  );
}

function TierEditor({ tier }: { tier: Tier }) {
  const update = useUpdateTier(tier.key);
  const remove = useDeleteTier(tier.key);
  const [confirming, setConfirming] = useState(false);
  return (
    <TierForm
      draft={draftOf(tier, 0)}
      pending={update.isPending}
      error={update.error ?? remove.error}
      onSave={(d) => update.mutate(bodyOf(d))}
    >
      <button
        type="button"
        className="inline-flex h-9 items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-4 font-semibold text-[11px] text-rose-700 uppercase tracking-widest hover:bg-rose-100 disabled:opacity-50 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
        disabled={remove.isPending || tier.schools > 0}
        title={tier.schools > 0 ? t('tiers.inUse') : undefined}
        onClick={() => {
          remove.reset();
          setConfirming(true);
        }}
      >
        {t('tiers.delete')}
      </button>
      {confirming && (
        <ConfirmDelete
          name={tier.title}
          kind={t('adminUi.kind.tier')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => setConfirming(false) })}
        />
      )}
    </TierForm>
  );
}

function NewTier({ next, onDone }: { next: number; onDone: () => void }) {
  const create = useCreateTier();
  return (
    <TierForm
      draft={draftOf(null, next)}
      isNew
      pending={create.isPending}
      error={create.error}
      onSave={(d) => create.mutate({ key: d.key.trim(), ...bodyOf(d) }, { onSuccess: onDone })}
    >
      <button type="button" className={SECONDARY} onClick={onDone}>
        {t('common.cancel')}
      </button>
    </TierForm>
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
    <form onSubmit={submit} className="grid gap-3 text-sm">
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
      <div className={LABEL}>{t('adminUi.tiers.features')}</div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FLAGS.map((flag) => (
          <FeatureBox
            key={flag}
            label={t(`tiers.flag.${flag}`)}
            checked={d.flags[flag]}
            onChange={(on) => set('flags', { ...d.flags, [flag]: on })}
          />
        ))}
        <FeatureBox
          label={t('tiers.highlight')}
          checked={d.highlight}
          onChange={(on) => set('highlight', on)}
        />
        <FeatureBox
          label={t('tiers.active')}
          checked={d.active}
          onChange={(on) => set('active', on)}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        {children}
        <button type="submit" className={PRIMARY} disabled={pending}>
          {t(isNew ? 'tiers.create' : 'tiers.save')}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-kiwi-danger">
          {failureText(error)}
        </p>
      ) : null}
    </form>
  );
}

function FeatureBox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-kiwi-border bg-kiwi-surface px-3 py-2">
      <span className="min-w-0 font-semibold text-kiwi-text text-xs">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
