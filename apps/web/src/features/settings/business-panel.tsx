import { ApiCallError, type OwnedBusiness, type OwnedSchool } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Card, SectionHead } from './box';
import {
  useBusinessInvite,
  useBusinessPeople,
  useJoinBusinessSchool,
  useMyBusinesses,
} from './use-business';

/**
 * Settings, Business (the old BusinessOrgPanel and TeamManager): for people
 * an operator named as a business's owner. Pick the active business, see
 * its schools with combined people and AI usage, join a school as an admin
 * so it opens in the app, and invite staff to several schools at once.
 */

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');
const INPUT =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 text-[13px] text-kiwi-text focus:border-kiwi-border-strong focus:outline-none';
const dollars = (micros: number) => `$${(micros / 1_000_000).toFixed(2)}`;

export function BusinessPanel() {
  const mine = useMyBusinesses();
  const [picked, setPicked] = useState<string | null>(null);
  if (mine.isPending) return <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>;
  if (mine.error) {
    return (
      <p role="alert" className="text-[12px] text-kiwi-danger">
        {failure(mine.error)}
      </p>
    );
  }
  const list = mine.data.businesses;
  const business = list.find((b) => b.id === picked) ?? list[0];
  return (
    <div className="grid gap-4">
      <SectionHead
        title={t('wsSettings.nav.business')}
        subtitle={t('myBusiness.subtitle')}
        actions={
          list.length > 1 ? (
            <select
              value={business?.id ?? ''}
              onChange={(e) => setPicked(e.target.value)}
              aria-label={t('myBusiness.active')}
              className="rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-1 text-[12px]"
            >
              {list.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />
      {business ? (
        <Business key={business.id} business={business} />
      ) : (
        <p className="text-[12px] text-kiwi-muted">{t('myBusiness.none')}</p>
      )}
    </div>
  );
}

function Business({ business }: { business: OwnedBusiness }) {
  const total = (pick: (s: OwnedSchool) => number) =>
    business.schools.reduce((sum, s) => sum + pick(s), 0);
  const totals = [
    [t('myBusiness.schools'), String(business.schools.length)],
    [t('myBusiness.staff'), String(total((s) => s.staff))],
    [t('myBusiness.students'), String(total((s) => s.students))],
    [t('myBusiness.classes'), String(total((s) => s.classes))],
    [t('myBusiness.aiSpent'), dollars(total((s) => s.aiSpentMicros))],
  ];
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {totals.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-kiwi-border bg-kiwi-surface p-3">
            <p className="text-[11px] text-kiwi-muted">{label}</p>
            <p className="font-semibold text-kiwi-text text-lg tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <Card title={t('myBusiness.schoolList')}>
        {business.schools.length === 0 ? (
          <p className="text-[12px] text-kiwi-muted">{t('myBusiness.noSchools')}</p>
        ) : (
          <ul className="divide-y divide-kiwi-border">
            {business.schools.map((s) => (
              <SchoolRow key={s.id} businessId={business.id} school={s} />
            ))}
          </ul>
        )}
      </Card>
      <InviteForm business={business} />
      <People business={business} />
    </>
  );
}

function SchoolRow({ businessId, school }: { businessId: string; school: OwnedSchool }) {
  const join = useJoinBusinessSchool(businessId);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]">
      <div className="min-w-0">
        <p className="font-medium text-kiwi-text">{school.name}</p>
        <p className="text-[11px] text-kiwi-muted">
          {t('myBusiness.schoolLine', {
            staff: school.staff,
            students: school.students,
            classes: school.classes,
            invites: school.openInvites,
            ai: dollars(school.aiSpentMicros),
          })}
        </p>
        {join.error && <p className="text-kiwi-danger">{failure(join.error)}</p>}
      </div>
      {school.myRole ? (
        <span className="rounded-full bg-kiwi-surface-muted px-2 py-0.5 text-[11px] text-kiwi-text-2">
          {t('myBusiness.youAre', { role: t(`role.${school.myRole}`) })}
        </span>
      ) : (
        <button
          type="button"
          disabled={join.isPending}
          onClick={() => join.mutate(school.id)}
          className="rounded-md border border-kiwi-border px-2 py-1 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-50"
        >
          {t('myBusiness.join')}
        </button>
      )}
    </li>
  );
}

function InviteForm({ business }: { business: OwnedBusiness }) {
  const invite = useBusinessInvite(business.id);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'teacher' | 'admin'>('teacher');
  const [schoolIds, setSchoolIds] = useState<string[]>([]);
  const [done, setDone] = useState('');
  const toggle = (id: string) =>
    setSchoolIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  function submit(e: FormEvent) {
    e.preventDefault();
    setDone('');
    invite.mutate(
      { email: email.trim(), role, schoolIds },
      {
        onSuccess: (r) => {
          setDone(
            t('myBusiness.invited', { n: r.invited.length, already: r.alreadyMember.length }),
          );
          setEmail('');
        },
      },
    );
  }
  if (business.schools.length === 0) return null;
  return (
    <Card title={t('myBusiness.invite')}>
      <form onSubmit={submit} className="grid gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid min-w-0 flex-1 gap-1 text-[12px] text-kiwi-text-2">
            {t('myBusiness.email')}
            <input
              type="email"
              required
              className={INPUT}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-[12px] text-kiwi-text-2">
            {t('myBusiness.role')}
            <select
              className={INPUT}
              value={role}
              onChange={(e) => setRole(e.target.value as 'teacher' | 'admin')}
            >
              <option value="teacher">{t('role.teacher')}</option>
              <option value="admin">{t('role.admin')}</option>
            </select>
          </label>
        </div>
        <fieldset className="flex flex-wrap gap-3 text-[12px]">
          <legend className="mb-1 text-kiwi-text-2">{t('myBusiness.inviteTo')}</legend>
          {business.schools.map((s) => (
            <label key={s.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={schoolIds.includes(s.id)}
                onChange={() => toggle(s.id)}
              />
              {s.name}
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={invite.isPending || schoolIds.length === 0 || !email.trim()}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-[12px] text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {t('myBusiness.sendInvite')}
          </button>
          {done && (
            <span role="status" className="text-[12px] text-emerald-700 dark:text-emerald-300">
              {done}
            </span>
          )}
          {invite.error && (
            <span role="alert" className="text-[12px] text-kiwi-danger">
              {failure(invite.error)}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

function People({ business }: { business: OwnedBusiness }) {
  const people = useBusinessPeople(business.id);
  const name = (id: string) => business.schools.find((s) => s.id === id)?.name ?? id;
  return (
    <Card title={t('myBusiness.people')}>
      {people.isPending ? (
        <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>
      ) : people.error ? (
        <p role="alert" className="text-[12px] text-kiwi-danger">
          {failure(people.error)}
        </p>
      ) : people.data.people.length === 0 ? (
        <p className="text-[12px] text-kiwi-muted">{t('myBusiness.noPeople')}</p>
      ) : (
        <ul className="divide-y divide-kiwi-border">
          {people.data.people.map((p) => (
            <li key={p.userId} className="py-1.5 text-[12px]">
              <span className="font-medium text-kiwi-text">{p.name ?? p.email}</span>
              {p.name && <span className="ml-1.5 text-kiwi-muted">{p.email}</span>}
              <span className="block text-[11px] text-kiwi-muted">
                {p.schools.map((s) => `${name(s.schoolId)} (${t(`role.${s.role}`)})`).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
