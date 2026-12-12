import type { ResponseOf, routes } from '@kiwiteach/shared';
import { ChevronDown } from 'lucide-react';
import { type FormEvent, useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { dollars } from '../settings/use-settings';
import { SchoolPlan } from './admin-billing';
import { Businesses, SchoolPeople } from './admin-business';
import { useAdminSchools, useCollections, useSetBudget, useSetGrants } from './use-admin';

type School = ResponseOf<typeof routes.adminSchools>['schools'][number];

/** Every school (newest first, or searched), each opening to its AI limit and banks. */
export function AdminSchools() {
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const schools = useAdminSchools(q);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="grid min-w-0 gap-3">
      <Businesses />
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('admin.searchSchools')}
        aria-label={t('admin.searchSchools')}
        className="h-10 min-w-0 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3"
      />
      {schools.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {schools.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {t('admin.schoolsFailed')}
        </p>
      )}
      {schools.data?.schools.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('admin.noSchools')}</p>
      )}
      <ul className="grid gap-2">
        {schools.data?.schools.map((s) => (
          <li key={s.id} className="rounded-xl border border-kiwi-border bg-kiwi-surface">
            <button
              type="button"
              aria-expanded={open === s.id}
              onClick={() => setOpen(open === s.id ? null : s.id)}
              className="flex w-full min-w-0 items-center gap-3 p-3 text-left"
            >
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-medium">{s.name}</span>
                <span className="truncate text-kiwi-muted text-xs">
                  {s.slug} ·{' '}
                  {t('admin.schoolRow', {
                    members: s.members,
                    spent: dollars(s.spentMicros),
                    limit: dollars(s.limitMicros),
                  })}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`size-4 shrink-0 text-kiwi-muted transition-transform ${open === s.id ? 'rotate-180' : ''}`}
              />
            </button>
            {open === s.id && <SchoolControls key={s.id} school={s} />}
          </li>
        ))}
      </ul>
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
    <div className="grid gap-4 border-kiwi-border border-t p-3">
      <SchoolPeople schoolId={school.id} />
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
      <fieldset className="grid min-w-0 gap-2">
        <legend className="font-medium text-sm">{t('admin.banks')}</legend>
        <p className="text-kiwi-muted text-xs">{t('admin.banksHint')}</p>
        {collections.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
        <div className="grid gap-1 sm:grid-cols-2">
          {collections.data?.collections.map((c) => (
            <label key={c.id} className="flex min-w-0 items-center gap-2 text-sm">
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
              <span className="truncate">{c.name}</span>
              {c.catalog && (
                <span className="shrink-0 text-kiwi-muted text-xs">{t('admin.catalog')}</span>
              )}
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
