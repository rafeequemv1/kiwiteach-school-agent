import type { ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { BusinessOwners } from './admin-business-owners';
import {
  useBusinesses,
  useCreateBusiness,
  useDeleteBusiness,
  useRenameBusiness,
  useSchoolDetail,
  useSetSchoolBusiness,
} from './use-people';

type Business = ResponseOf<typeof routes.businesses>['businesses'][number];

/** Businesses that group schools (centres), as in the old Admin > Business. */
export function Businesses() {
  const businesses = useBusinesses();
  const create = useCreateBusiness();
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate(name.trim(), { onSuccess: () => setName('') });
  };
  return (
    <Card title={t('business.title')}>
      <p className="text-kiwi-muted text-xs">{t('business.hint')}</p>
      <ul className="grid gap-2">
        {businesses.data?.businesses.map((b) => (
          <BusinessRow key={`${b.id}${b.name}`} business={b} />
        ))}
      </ul>
      {businesses.data?.businesses.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('business.none')}</p>
      )}
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Field
            label={t('business.name')}
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!name.trim() || create.isPending}>
          {t('business.add')}
        </Button>
      </form>
      {(create.error ?? businesses.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(create.error ?? businesses.error)}
        </p>
      )}
    </Card>
  );
}

function BusinessRow({ business }: { business: Business }) {
  const [name, setName] = useState(business.name);
  const rename = useRenameBusiness(business.id);
  const remove = useDeleteBusiness(business.id);
  return (
    <li className="flex flex-wrap items-end gap-2 rounded-lg border border-kiwi-border p-2">
      <div className="min-w-0 flex-1 basis-48">
        <Field
          label={t('business.schools', { count: business.schoolIds.length })}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <Button
        disabled={!name.trim() || name.trim() === business.name || rename.isPending}
        onClick={() => rename.mutate(name.trim())}
      >
        {t('business.rename')}
      </Button>
      <QuietButton
        className="text-kiwi-danger"
        disabled={remove.isPending}
        onClick={() => {
          if (window.confirm(t('business.deleteConfirm', { name: business.name }))) remove.mutate();
        }}
      >
        {t('business.delete')}
      </QuietButton>
      {(rename.error ?? remove.error) && (
        <span role="alert" className="basis-full text-kiwi-danger text-sm">
          {failureText(rename.error ?? remove.error)}
        </span>
      )}
      <BusinessOwners businessId={business.id} />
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
      <label className="grid max-w-sm gap-1 font-medium">
        {t('business.ofSchool')}
        <select
          value={data.businessId ?? ''}
          disabled={setBusiness.isPending}
          onChange={(e) => setBusiness.mutate(e.target.value || null)}
          className="h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2 font-normal"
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
      <section className="grid gap-1">
        <h3 className="font-medium">{t('business.classes', { count: data.classes.length })}</h3>
        {data.classes.length === 0 && <p className="text-kiwi-muted">{t('business.noClasses')}</p>}
        <ul className="grid gap-0.5 sm:grid-cols-2">
          {data.classes.map((k) => (
            <li key={k.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{k.name}</span>
              <span className="text-kiwi-muted">
                {t('business.students', { count: k.students })}
              </span>
            </li>
          ))}
        </ul>
        {data.unassignedStudents > 0 && (
          <p className="text-kiwi-muted text-xs">
            {t('business.unassigned', { count: data.unassignedStudents })}
          </p>
        )}
      </section>
      <section className="grid gap-1">
        <h3 className="font-medium">{t('business.members', { count: data.members.length })}</h3>
        <ul className="grid gap-0.5">
          {data.members.map((m) => (
            <li key={m.userId} className="flex flex-wrap justify-between gap-2">
              <span className="min-w-0 truncate">
                {m.displayName ?? m.email}
                {m.displayName && <span className="text-kiwi-muted"> · {m.email}</span>}
              </span>
              <span className="text-kiwi-muted">
                {t(`role.${m.role}`)}
                {m.status !== 'active' && ` · ${m.status}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
