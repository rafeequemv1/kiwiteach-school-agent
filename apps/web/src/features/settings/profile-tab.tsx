import type { ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Field } from '../../ui';
import { DARK_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { initialsFor } from '../shell/account-menu';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './box';
import { useSignOutOthers, useUpdateProfile } from './use-settings';

type Me = ResponseOf<typeof routes.me>;

const TILE = 'rounded-lg border border-kiwi-border bg-kiwi-surface-muted/40 p-3';
const LABEL = 'font-black text-[10px] text-kiwi-faint uppercase tracking-widest';

const pretty = (v: string | null | undefined) => (v?.trim() ? v : '—');

/** The old Profile panel: account details in tiles, an avatar preview, then the editable name. */
export function ProfileTab({ me }: { me: Me }) {
  const role = t(`settings.accountType.${me.user.accountType ?? 'teacher'}`);
  const items = [
    { label: t('wsSettings.field.userId'), value: me.user.id },
    { label: t('wsSettings.field.email'), value: me.user.email },
    { label: t('wsSettings.field.role'), value: role },
    { label: t('wsSettings.field.fullName'), value: me.user.displayName },
    {
      label: t('wsSettings.field.schools'),
      value: me.schools.map((s) => s.name).join(', '),
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {items.map((it) => (
        <div key={it.label} className={TILE}>
          <p className={LABEL}>{it.label}</p>
          <p className="mt-1 break-all font-medium text-kiwi-text text-sm">{pretty(it.value)}</p>
        </div>
      ))}
      <div className="rounded-lg border border-kiwi-border bg-kiwi-surface p-4 md:col-span-2">
        <p className={LABEL}>{t('wsSettings.field.avatar')}</p>
        <div className="mt-3 flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-full bg-brand-500 font-semibold text-sm text-white">
            {initialsFor(me.user)}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-kiwi-text text-sm">
              {me.user.displayName?.trim() || me.user.email}
            </p>
            <p className="text-[12px] text-kiwi-muted">{t('wsSettings.rolePrefix', { role })}</p>
          </div>
        </div>
      </div>
      <div className="md:col-span-2">
        <NameCard me={me} />
      </div>
      <div className="md:col-span-2">
        <SessionsCard />
      </div>
    </div>
  );
}

function NameCard({ me }: { me: Me }) {
  const [name, setName] = useState(me.user.displayName ?? '');
  const save = useUpdateProfile();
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
          <button type="submit" className={DARK_BUTTON} disabled={save.isPending || !name.trim()}>
            {t('settings.save')}
          </button>
          {save.isSuccess && (
            <span role="status" className="text-[12px] text-kiwi-muted">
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
    </Card>
  );
}

function SessionsCard() {
  const others = useSignOutOthers();
  return (
    <Card title={t('wsSettings.sessions')}>
      <div className="flex flex-wrap items-center gap-2">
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
