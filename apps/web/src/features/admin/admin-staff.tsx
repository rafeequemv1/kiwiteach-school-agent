import { PLATFORM_ROLES, type PlatformRole } from '@kiwiteach/shared';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { failureText } from '../review/errors';
import { PlatformAuditList } from './admin-permissions';
import { useAdminUsers, useSetRoles } from './use-admin';

/** Staff accounts: find a person and give or take the reviewer and operator roles. */
export function StaffRoles() {
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const users = useAdminUsers(q);
  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-kiwi-muted text-sm">{t('platform.staffHint')}</p>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('admin.searchUsers')}
        aria-label={t('admin.searchUsers')}
        className="h-10 min-w-0 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3"
      />
      {users.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(users.error)}
        </p>
      )}
      {q.length >= 2 && users.data?.users.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('admin.noUsers')}</p>
      )}
      <ul className="grid gap-2">
        {q.length >= 2 &&
          users.data?.users.map((u) => <UserRow key={`${u.id}${u.roles.join()}`} user={u} />)}
      </ul>
      <PlatformAuditList />
    </div>
  );
}

function UserRow({
  user,
}: {
  user: { id: string; email: string; displayName: string | null; roles: PlatformRole[] };
}) {
  const [roles, setRoles] = useState(user.roles);
  const save = useSetRoles(user.id);
  const changed = [...roles].sort().join() !== [...user.roles].sort().join();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-kiwi-border bg-kiwi-surface p-3">
      <span className="grid min-w-0 flex-1 basis-56">
        <span className="truncate font-medium">{user.displayName ?? user.email}</span>
        <span className="truncate text-kiwi-muted text-xs">{user.email}</span>
      </span>
      {PLATFORM_ROLES.map((role) => (
        <label key={role} className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={roles.includes(role)}
            onChange={(e) =>
              setRoles((was) => (e.target.checked ? [...was, role] : was.filter((r) => r !== role)))
            }
          />
          {t(role === 'reviewer' ? 'admin.reviewer' : 'admin.operator')}
        </label>
      ))}
      <Button disabled={!changed || save.isPending} onClick={() => save.mutate(roles)}>
        {t('admin.saveRoles')}
      </Button>
      {save.error && (
        <span role="alert" className="basis-full text-kiwi-danger text-sm">
          {failureText(save.error)}
        </span>
      )}
    </li>
  );
}
