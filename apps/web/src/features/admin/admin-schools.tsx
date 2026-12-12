import type { ResponseOf, routes } from '@kiwiteach/shared';
import { Building2, ChevronDown, SearchX } from 'lucide-react';
import { type FormEvent, useDeferredValue, useMemo, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { dollars } from '../settings/use-settings';
import { SchoolPlan } from './admin-billing';
import { Businesses, SchoolPeople } from './admin-business';
import { AdminLoading, Chip, EmptyState, INPUT, LABEL } from './admin-kit';
import { useAdminSchools, useCollections, useSetBudget, useSetGrants } from './use-admin';

type School = ResponseOf<typeof routes.adminSchools>['schools'][number];

/**
 * Admin → Business, as the old page: businesses first (add, open, delete),
 * then every school (centre) as a card that opens to its business, classes,
 * members, plan, AI limit and question banks.
 */
export function AdminSchools() {
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const schools = useAdminSchools(q);
  const [open, setOpen] = useState<string | null>(null);
  const names = useMemo(
    () => new Map((schools.data?.schools ?? []).map((s) => [s.id, s.name])),
    [schools.data],
  );
  return (
    <div className="grid min-w-0 gap-6">
      <Businesses schoolNames={names} />
      <section className="grid min-w-0 gap-3 rounded-md border border-kiwi-border border-dashed bg-kiwi-surface-muted/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={LABEL}>{t('adminUi.business.schools')}</h2>
          {schools.data && (
            <span className="text-[11px] text-kiwi-muted">
              {t('adminUi.schoolCount', { count: schools.data.schools.length })}
            </span>
          )}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('admin.searchSchools')}
          aria-label={t('admin.searchSchools')}
          className={`${INPUT} bg-kiwi-surface`}
        />
        {schools.isPending && <AdminLoading>{t('common.loading')}</AdminLoading>}
        {schools.isError && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {t('admin.schoolsFailed')}
          </p>
        )}
        {schools.data?.schools.length === 0 && (
          <EmptyState icon={SearchX}>{t('admin.noSchools')}</EmptyState>
        )}
        <ul className="grid gap-2">
          {schools.data?.schools.map((s) => (
            <li
              key={s.id}
              className="overflow-hidden rounded-md border border-kiwi-border bg-kiwi-surface transition-colors hover:border-kiwi-border-strong"
            >
              <button
                type="button"
                aria-expanded={open === s.id}
                onClick={() => setOpen(open === s.id ? null : s.id)}
                className="flex w-full min-w-0 items-center gap-2 p-3 text-left"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md border border-kiwi-border bg-kiwi-surface-muted text-kiwi-muted">
                  <Building2 aria-hidden="true" className="size-[18px]" />
                </span>
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-medium text-[13px] text-kiwi-text">{s.name}</span>
                  <span className="truncate text-[10px] text-kiwi-muted">
                    {s.slug} ·{' '}
                    {t('admin.schoolRow', {
                      members: s.members,
                      spent: dollars(s.spentMicros),
                      limit: dollars(s.limitMicros),
                    })}
                  </span>
                </span>
                <Chip tone={s.plan === 'free' ? 'neutral' : 'violet'}>{s.plan}</Chip>
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-md border ${open === s.id ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-kiwi-border text-kiwi-muted'}`}
                >
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-4 transition-transform ${open === s.id ? 'rotate-180' : ''}`}
                  />
                </span>
              </button>
              {open === s.id && <SchoolControls key={s.id} school={s} />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SchoolControls({ school }: { school: School }) {
  const [limit, setLimit] = useState(String(school.limitMicros / 1_000_000));
  const budget = useSetBudget(school.id);
  const collections = useCollections();
  const [granted, setGranted] = useState(new Set(school.grants));
  const grants = useSetGrants(school.id);
  const limitMicros = Math.round(Number(limit) * 1_000_000);
  const validLimit = limit.trim() !== '' && Number.isFinite(limitMicros) && limitMicros >= 0;
  const grantsChanged =
    granted.size !== school.grants.length || school.grants.some((g) => !granted.has(g));

  const saveBudget = (e: FormEvent) => {
    e.preventDefault();
    if (validLimit) budget.mutate(limitMicros);
  };

  return (
    <div className="grid gap-4 border-kiwi-border border-t bg-kiwi-surface-muted/50 px-3 py-3">
      <SchoolPeople schoolId={school.id} />
      <div className="grid gap-4 rounded-md border border-kiwi-border bg-kiwi-surface p-3">
        <SchoolPlan schoolId={school.id} plan={school.plan} />
        <form onSubmit={saveBudget} className="flex flex-wrap items-end gap-2">
          <div className="w-44">
            <Field
              label={t('admin.budget')}
              type="number"
              min={0}
              max={1000}
              step="0.01"
              inputMode="decimal"
              value={limit}
              onChange={(e) => {
                setLimit(e.target.value);
                budget.reset();
              }}
            />
          </div>
          <Button
            type="submit"
            disabled={!validLimit || limitMicros === school.limitMicros || budget.isPending}
          >
            {t('admin.saveBudget')}
          </Button>
          {budget.error && (
            <span role="alert" className="text-kiwi-danger text-sm">
              {failureText(budget.error)}
            </span>
          )}
        </form>
      </div>
      <fieldset className="grid min-w-0 gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-2.5">
        <legend className={`${LABEL} px-1`}>{t('admin.banks')}</legend>
        <p className="text-[11px] text-kiwi-muted">{t('admin.banksHint')}</p>
        {collections.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
          {collections.data?.collections.map((c) => (
            <label
              key={c.id}
              className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-medium text-[11px] text-kiwi-text">{c.name}</span>
                {c.catalog && <Chip tone="teal">{t('admin.catalog')}</Chip>}
              </span>
              <input
                type="checkbox"
                disabled={c.catalog}
                checked={c.catalog || granted.has(c.id)}
                onChange={(e) =>
                  setGranted((was) => {
                    const next = new Set(was);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    return next;
                  })
                }
              />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="justify-self-start"
            disabled={!grantsChanged || grants.isPending}
            onClick={() => grants.mutate([...granted])}
          >
            {t('admin.saveBanks')}
          </Button>
          {grants.error && (
            <span role="alert" className="text-kiwi-danger text-sm">
              {failureText(grants.error)}
            </span>
          )}
        </div>
      </fieldset>
    </div>
  );
}
