import type { ResponseOf, routes } from '@kiwiteach/shared';
import { BriefcaseBusiness, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { BusinessOwners } from './admin-business-owners';
import {
  Chip,
  ConfirmDelete,
  EmptyState,
  ICON_BUTTON,
  ICON_DANGER,
  INPUT,
  LABEL,
  PRIMARY,
  ROW_SELECT,
  SECONDARY,
} from './admin-kit';
import {
  useBusinesses,
  useCreateBusiness,
  useDeleteBusiness,
  useRenameBusiness,
  useSchoolDetail,
  useSetSchoolBusiness,
} from './use-people';

type Business = ResponseOf<typeof routes.businesses>['businesses'][number];

/** The old Admin > Business: an "Add business" bar, then one card per business. */
export function Businesses({ schoolNames }: { schoolNames: Map<string, string> }) {
  const businesses = useBusinesses();
  const create = useCreateBusiness();
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate(name.trim(), { onSuccess: () => setName('') });
  };
  return (
    <section className="grid min-w-0 gap-3">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          aria-label={t('business.name')}
          placeholder={t('adminUi.business.newName')}
          className={`${INPUT} flex-1`}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className={PRIMARY} disabled={!name.trim() || create.isPending}>
          <Plus aria-hidden="true" className="size-4" />
          {t('business.add')}
        </button>
      </form>
      <p className="text-[11px] text-kiwi-muted">{t('business.hint')}</p>
      {(create.error ?? businesses.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(create.error ?? businesses.error)}
        </p>
      )}
      <ul className="grid gap-3">
        {businesses.data?.businesses.map((b) => (
          <BusinessRow key={`${b.id}${b.name}`} business={b} schoolNames={schoolNames} />
        ))}
      </ul>
      {businesses.data?.businesses.length === 0 && (
        <EmptyState icon={BriefcaseBusiness}>{t('business.none')}</EmptyState>
      )}
    </section>
  );
}

function BusinessRow({
  business,
  schoolNames,
}: {
  business: Business;
  schoolNames: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(business.name);
  const rename = useRenameBusiness(business.id);
  const remove = useDeleteBusiness(business.id);
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="overflow-hidden rounded-md border border-kiwi-border bg-kiwi-surface">
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-kiwi-border bg-kiwi-surface-muted text-kiwi-text-2">
            <BriefcaseBusiness aria-hidden="true" className="size-5" />
          </span>
          <span className="grid min-w-0">
            <span className="truncate font-semibold text-[13px] text-kiwi-text">
              {business.name}
            </span>
            <span className="text-[10px] text-kiwi-muted">
              {t('business.schools', { count: business.schoolIds.length })}
            </span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-expanded={open}
            aria-label={t('adminUi.business.open', { name: business.name })}
            className={
              open
                ? `${ICON_BUTTON} border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white dark:border-white dark:bg-white dark:text-zinc-900`
                : ICON_BUTTON
            }
            onClick={() => setOpen(!open)}
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>
          <button
            type="button"
            className={ICON_DANGER}
            title={t('business.delete')}
            aria-label={t('business.delete')}
            disabled={remove.isPending}
            onClick={() => {
              remove.reset();
              setConfirming(true);
            }}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      {confirming && (
        <ConfirmDelete
          name={business.name}
          kind={t('adminUi.kind.business')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => setConfirming(false) })}
        />
      )}
      {(rename.error ?? remove.error) && (
        <p role="alert" className="px-3 pb-2 text-kiwi-danger text-sm">
          {failureText(rename.error ?? remove.error)}
        </p>
      )}
      {open && (
        <div className="grid gap-3 border-kiwi-border border-t bg-kiwi-surface-muted/40 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label={t('adminUi.business.rename')}
              className={`${INPUT} h-9 min-w-48 flex-1 bg-kiwi-surface`}
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              type="button"
              className={SECONDARY}
              disabled={!name.trim() || name.trim() === business.name || rename.isPending}
              onClick={() => rename.mutate(name.trim())}
            >
              {t('business.rename')}
            </button>
          </div>
          <div className="grid gap-1.5 rounded-md border border-kiwi-border bg-kiwi-surface p-2.5">
            <p className={LABEL}>{t('adminUi.business.schoolsIn')}</p>
            {business.schoolIds.length === 0 ? (
              <p className="text-[11px] text-kiwi-faint">{t('adminUi.business.noSchools')}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {business.schoolIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1 font-medium text-[11px] text-kiwi-text-2"
                  >
                    {schoolNames.get(id) ?? id.slice(0, 8)}
                  </span>
                ))}
              </div>
            )}
          </div>
          <BusinessOwners businessId={business.id} />
        </div>
      )}
    </li>
  );
}

/** In a school's admin controls: its business, classes (batches) and members. */
export function SchoolPeople({ schoolId }: { schoolId: string }) {
  const detail = useSchoolDetail(schoolId);
  const businesses = useBusinesses();
  const setBusiness = useSetSchoolBusiness(schoolId);
  const data = detail.data;
  if (detail.error) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(detail.error)}
      </p>
    );
  }
  if (!data) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  return (
    <div className="grid gap-3 text-sm">
      <label className="flex flex-wrap items-center gap-2">
        <span className={LABEL}>{t('business.ofSchool')}</span>
        <select
          value={data.businessId ?? ''}
          disabled={setBusiness.isPending}
          onChange={(e) => setBusiness.mutate(e.target.value || null)}
          className={`${ROW_SELECT} min-w-[160px]`}
        >
          <option value="">{t('business.noBusiness')}</option>
          {businesses.data?.businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      {setBusiness.error && (
        <p role="alert" className="text-kiwi-danger">
          {failureText(setBusiness.error)}
        </p>
      )}
      <section className="grid gap-2">
        <h3 className={LABEL}>{t('business.classes', { count: data.classes.length })}</h3>
        {data.classes.length === 0 && (
          <p className="text-[11px] text-kiwi-faint">{t('business.noClasses')}</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {data.classes.map((k) => (
            <span
              key={k.id}
              title={t('business.students', { count: k.students })}
              className="inline-flex items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1 font-medium text-[11px] text-kiwi-text-2"
            >
              <span className="max-w-[140px] truncate">{k.name}</span>
              <span className="rounded bg-kiwi-surface-muted px-1.5 py-0.5 font-semibold text-[9px] text-kiwi-muted">
                {k.students}
              </span>
            </span>
          ))}
        </div>
        {data.unassignedStudents > 0 && (
          <p className="text-[11px] text-kiwi-muted">
            {t('business.unassigned', { count: data.unassignedStudents })}
          </p>
        )}
      </section>
      <section className="grid gap-2">
        <h3 className={LABEL}>{t('business.members', { count: data.members.length })}</h3>
        <ul className="grid gap-1">
          {data.members.map((m) => (
            <li
              key={m.userId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-kiwi-border bg-kiwi-surface px-3 py-2"
            >
              <span className="grid min-w-0">
                <span className="truncate font-medium text-[12px]">{m.displayName ?? m.email}</span>
                {m.displayName && (
                  <span className="truncate text-[11px] text-kiwi-muted">{m.email}</span>
                )}
              </span>
              <span className="flex items-center gap-1">
                <Chip tone={m.role === 'owner' ? 'violet' : 'neutral'}>{t(`role.${m.role}`)}</Chip>
                {m.status !== 'active' && <Chip tone="amber">{m.status}</Chip>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
