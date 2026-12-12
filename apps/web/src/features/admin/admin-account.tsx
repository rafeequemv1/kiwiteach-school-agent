import { PLATFORM_ROLES, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';
import { useSetRoles } from './use-admin';
import { useSetCustomRole, useSuspend } from './use-people';

type Account = ResponseOf<typeof routes.adminAccounts>['accounts'][number];

export const accountDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN');

const SELECT = 'h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2';

/** One account opened in Admin > Users: its schools, roles, custom role and suspension. */
export function AccountControls({
  account,
  roles,
}: {
  account: Account;
  roles: { id: string; name: string }[];
}) {
  const [platform, setPlatform] = useState(account.platformRoles);
  const saveRoles = useSetRoles(account.id);
  const [custom, setCustom] = useState(account.customRoleId ?? '');
  const saveCustom = useSetCustomRole(account.id);
  const rolesChanged = [...platform].sort().join() !== [...account.platformRoles].sort().join();
  const error = saveRoles.error ?? saveCustom.error;
  return (
    <div className="grid gap-4 border-kiwi-border border-t bg-kiwi-surface-muted/50 p-3 text-sm">
      <section className="grid gap-1">
        <h3 className="font-medium">{t('people.schools')}</h3>
        {account.schools.length === 0 && <p className="text-kiwi-muted">{t('people.noSchools')}</p>}
        <ul className="grid gap-0.5">
          {account.schools.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-2">
              <span className="min-w-0 truncate">{s.name}</span>
              <span className="text-kiwi-muted">
                {t(`role.${s.role}`)}
                {s.status !== 'active' && ` · ${s.status}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="font-medium">{t('people.platformRoles')}</span>
        {PLATFORM_ROLES.map((role) => (
          <label key={role} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={platform.includes(role)}
              onChange={(e) =>
                setPlatform((was) =>
                  e.target.checked ? [...was, role] : was.filter((r) => r !== role),
                )
              }
            />
            {t(role === 'reviewer' ? 'admin.reviewer' : 'admin.operator')}
          </label>
        ))}
        <Button
          disabled={!rolesChanged || saveRoles.isPending}
          onClick={() => saveRoles.mutate(platform)}
        >
          {t('admin.saveRoles')}
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 font-medium">
          {t('people.customRole')}
          <select value={custom} onChange={(e) => setCustom(e.target.value)} className={SELECT}>
            <option value="">{t('people.noCustomRole')}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={custom === (account.customRoleId ?? '') || saveCustom.isPending}
          onClick={() => saveCustom.mutate(custom || null)}
        >
          {t('people.saveCustomRole')}
        </Button>
      </div>
      <p className="text-kiwi-muted text-xs">{t('people.customRoleHint')}</p>
      {error && (
        <p role="alert" className="text-kiwi-danger">
          {failureText(error)}
        </p>
      )}
      <Suspension account={account} />
    </div>
  );
}

function Suspension({ account }: { account: Account }) {
  const [reason, setReason] = useState('');
  const suspend = useSuspend(account.id);
  return (
    <div className="grid gap-2">
      {account.suspendedAt === null ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (window.confirm(t('people.suspendConfirm', { email: account.email }))) {
              suspend.mutate({ suspended: true, reason: reason.trim() || undefined });
            }
          }}
        >
          <div className="min-w-0 flex-1 basis-56">
            <Field
              label={t('people.suspendReason')}
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="bg-red-600 hover:bg-red-700"
            disabled={suspend.isPending}
          >
            {t('people.suspend')}
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-kiwi-danger">
            {t('people.suspendedSince', {
              date: accountDate(account.suspendedAt),
              reason: account.suspendReason ?? '—',
            })}
          </span>
          <Button disabled={suspend.isPending} onClick={() => suspend.mutate({ suspended: false })}>
            {t('people.unsuspend')}
          </Button>
        </div>
      )}
      {suspend.error && (
        <p role="alert" className="text-kiwi-danger">
          {failureText(suspend.error)}
        </p>
      )}
    </div>
  );
}
