import { ACCOUNTS_PAGE, type ResponseOf, type routes } from '@kiwiteach/shared';
import { ChevronDown } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { AccountControls, accountDate } from './admin-account';
import { PlatformAuditList } from './admin-permissions';
import { type AccountFilter, useAccounts, useCustomRoles } from './use-people';

type Account = ResponseOf<typeof routes.adminAccounts>['accounts'][number];
type RoleOption = { id: string; name: string };

/** Admin > Users: every account, searchable and paged, with roles and suspension. */
export function AdminUsers() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AccountFilter>('all');
  const [offset, setOffset] = useState(0);
  const q = useDeferredValue(search.trim());
  const accounts = useAccounts(q, filter, offset);
  const roles = useCustomRoles();
  const [open, setOpen] = useState<string | null>(null);
  const data = accounts.data;
  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-kiwi-muted text-sm">{t('people.usersHint')}</p>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setOffset(0);
          }}
          placeholder={t('admin.searchUsers')}
          aria-label={t('admin.searchUsers')}
          className="h-10 min-w-0 flex-1 basis-56 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3"
        />
        <select
          value={filter}
          aria-label={t('people.filter')}
          onChange={(e) => {
            setFilter(e.target.value as AccountFilter);
            setOffset(0);
          }}
          className="h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2"
        >
          <option value="all">{t('people.filterAll')}</option>
          <option value="staff">{t('people.filterStaff')}</option>
          <option value="suspended">{t('people.filterSuspended')}</option>
        </select>
      </div>
      {accounts.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(accounts.error)}
        </p>
      )}
      {accounts.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {data?.accounts.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('admin.noUsers')}</p>
      )}
      <ul className="grid gap-2">
        {data?.accounts.map((a) => (
          <li key={a.id} className="rounded-xl border border-kiwi-border bg-kiwi-surface">
            <button
              type="button"
              aria-expanded={open === a.id}
              onClick={() => setOpen(open === a.id ? null : a.id)}
              className="flex w-full min-w-0 items-center gap-3 p-3 text-left"
            >
              <AccountSummary account={a} roles={roles.data?.roles ?? []} />
              <ChevronDown
                aria-hidden="true"
                className={`size-4 shrink-0 text-kiwi-muted transition-transform ${open === a.id ? 'rotate-180' : ''}`}
              />
            </button>
            {open === a.id && (
              <AccountControls
                key={`${a.id}${a.platformRoles.join()}${a.customRoleId}${a.suspendedAt}`}
                account={a}
                roles={roles.data?.roles ?? []}
              />
            )}
          </li>
        ))}
      </ul>
      {data && data.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-kiwi-muted">
            {t('people.range', {
              from: offset + 1,
              to: offset + data.accounts.length,
              total: data.total,
            })}
          </span>
          <span className="flex gap-1">
            <QuietButton
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - ACCOUNTS_PAGE))}
            >
              {t('people.previous')}
            </QuietButton>
            <QuietButton
              disabled={data.nextOffset === null}
              onClick={() => data.nextOffset !== null && setOffset(data.nextOffset)}
            >
              {t('people.next')}
            </QuietButton>
          </span>
        </div>
      )}
      <PlatformAuditList />
    </div>
  );
}

function AccountSummary({ account: a, roles }: { account: Account; roles: RoleOption[] }) {
  const custom = roles.find((r) => r.id === a.customRoleId)?.name;
  const badges = [
    ...a.platformRoles.map((r) => t(r === 'reviewer' ? 'admin.reviewer' : 'admin.operator')),
    ...(custom ? [custom] : []),
  ];
  return (
    <span className="grid min-w-0 flex-1 gap-0.5">
      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="truncate font-medium">{a.displayName ?? a.email}</span>
        {a.suspendedAt !== null && (
          <span className="rounded border border-kiwi-danger px-1.5 py-0.5 font-medium text-[11px] text-kiwi-danger">
            {t('people.suspended')}
          </span>
        )}
        {badges.map((b) => (
          <span key={b} className="rounded bg-kiwi-hover px-1.5 py-0.5 text-[11px] text-kiwi-muted">
            {b}
          </span>
        ))}
      </span>
      <span className="truncate text-kiwi-muted text-xs">
        {t('people.accountLine', {
          email: a.email,
          schools: a.schools.length,
          method: a.signIn
            .map((m) => t(m === 'google' ? 'people.google' : 'people.email'))
            .join(', '),
          date: accountDate(a.createdAt),
        })}
      </span>
    </span>
  );
}
