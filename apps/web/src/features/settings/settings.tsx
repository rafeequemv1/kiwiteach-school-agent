import type { ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './card';
import { SchoolAdmin } from './school-admin';
import { MyInvites } from './school-invites';
import { StaffJoin } from './staff-join';
import { useLeaveSchool, useSignOutOthers, useUpdateProfile } from './use-settings';

type Me = ResponseOf<typeof routes.me>;

/** Settings: everyone's profile and schools; owners and admins also manage their school. */
export function Settings({ me }: { me: Me }) {
  const managed = me.schools.filter((s) => s.role === 'owner' || s.role === 'admin');
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6">
      <h1 className="font-semibold text-xl tracking-tight">{t('section.settings')}</h1>
      <Profile me={me} />
      <MySchools me={me} />
      {managed.length > 0 && <SchoolAdmin me={me} schools={managed} />}
    </div>
  );
}

function Profile({ me }: { me: Me }) {
  const [name, setName] = useState(me.user.displayName ?? '');
  const save = useUpdateProfile();
  const others = useSignOutOthers();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) save.mutate(name.trim());
  };
  return (
    <Card title={t('settings.profile')}>
      <form onSubmit={submit} className="grid gap-3">
        <Field
          label={t('settings.displayName')}
          hint={t('settings.displayNameHint')}
          value={name}
          maxLength={120}
          required
          autoComplete="name"
          onChange={(e) => {
            setName(e.target.value);
            save.reset();
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={save.isPending || !name.trim()}>
            {t('settings.save')}
          </Button>
          {save.isSuccess && (
            <span role="status" className="text-kiwi-muted text-sm">
              {t('settings.saved')}
            </span>
          )}
          {save.error && (
            <span role="alert" className="text-kiwi-danger text-sm">
              {failureText(save.error)}
            </span>
          )}
        </div>
      </form>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
        <dt className="text-kiwi-muted">{t('settings.email')}</dt>
        <dd className="break-all">{me.user.email}</dd>
        <dt className="text-kiwi-muted">{t('settings.accountType')}</dt>
        <dd>{t(`settings.accountType.${me.user.accountType ?? 'teacher'}`)}</dd>
      </dl>
      <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-t pt-3">
        <ConfirmButton
          question={t('settings.signOutOthersConfirm')}
          disabled={others.isPending}
          onConfirm={() => others.mutate()}
        >
          {t('settings.signOutOthers')}
        </ConfirmButton>
        {others.data && (
          <span role="status" className="text-kiwi-muted text-sm">
            {t('settings.signedOutOthers', { count: others.data.ended })}
          </span>
        )}
      </div>
    </Card>
  );
}

function MySchools({ me }: { me: Me }) {
  const leave = useLeaveSchool();
  return (
    <Card title={t('settings.mySchools')}>
      <MyInvites />
      {me.schools.length === 0 ? (
        <p className="text-kiwi-muted text-sm">{t('settings.noSchools')}</p>
      ) : (
        <ul className="grid divide-y divide-kiwi-border">
          {me.schools.map((s) => (
            <li key={s.id} className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
              <span className="rounded-full bg-kiwi-hover px-2 py-0.5 text-kiwi-muted text-xs">
                {t(`role.${s.role}`)}
              </span>
              {s.role !== 'owner' && (
                <ConfirmButton
                  danger
                  question={t('settings.leaveConfirm', { school: s.name })}
                  disabled={leave.isPending}
                  onConfirm={() => leave.mutate(s.id)}
                >
                  {t('settings.leave')}
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {leave.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(leave.error)}
        </p>
      )}
      {me.user.accountType !== 'student' && <StaffJoin />}
    </Card>
  );
}
