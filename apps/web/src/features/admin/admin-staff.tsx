import { ACCOUNTS_PAGE, type ResponseOf, type routes } from '@kiwiteach/shared';
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, UserX } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { GoogleLogo } from '../../ui/google-logo';
import { failureText } from '../review/errors';
import { AccountControls, accountDate } from './admin-account';
import { AdminLoading, Chip, EmptyState, ICON_BUTTON, INPUT, SECONDARY } from './admin-kit';
import { PlatformAuditList } from './admin-permissions';
import { type AccountFilter, useAccounts, useCustomRoles } from './use-people';

type Account = ResponseOf<typeof routes.adminAccounts>['accounts'][number];
type RoleOption = { id: string; name: string };

/** Admin > Users, laid out like the old Users page: search and role filter, one card per account. */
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
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[12px] text-kiwi-muted">{t('people.usersHint')}</p>
        <button
          type="button"
          className={SECONDARY}
          disabled={accounts.isFetching}
          onClick={() => void accounts.refetch()}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          {t('adminUi.refresh')}
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setOffset(0);
          }}
          placeholder={t('admin.searchUsers')}
          aria-label={t('admin.searchUsers')}
          className={INPUT}
        />
        <select
          value={filter}
          aria-label={t('people.filter')}
          onChange={(e) => {
            setFilter(e.target.value as AccountFilter);
            setOffset(0);
          }}
          className={`${INPUT} uppercase tracking-wide`}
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
      {accounts.isPending && <AdminLoading>{t('adminUi.loadingUsers')}</AdminLoading>}
      {data?.accounts.length === 0 && <EmptyState icon={UserX}>{t('admin.noUsers')}</EmptyState>}
      <ul className="grid gap-2">
        {data?.accounts.map((a) => (
          <li
            key={a.id}
            className="rounded-xl border border-kiwi-border bg-kiwi-surface transition-colors hover:border-kiwi-border-strong"
          >
            <button
              type="button"
              aria-expanded={open === a.id}
              onClick={() => setOpen(open === a.id ? null : a.id)}
              className="grid w-full min-w-0 grid-cols-1 items-center gap-3 p-3 text-left md:grid-cols-[1.6fr_0.8fr_1fr_1fr_auto]"
            >
              <AccountSummary account={a} roles={roles.data?.roles ?? []} />
              <span
                className={`grid size-8 place-items-center justify-self-end rounded-md border ${open === a.id ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-kiwi-border text-kiwi-muted'}`}
              >
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 transition-transform ${open === a.id ? 'rotate-180' : ''}`}
                />
              </span>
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-kiwi-muted uppercase tracking-wide">
            {t('people.range', {
              from: offset + 1,
              to: offset + data.accounts.length,
              total: data.total,
            })}
          </span>
          <span className="flex gap-1">
            <button
              type="button"
              className={ICON_BUTTON}
              aria-label={t('people.previous')}
              title={t('people.previous')}
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - ACCOUNTS_PAGE))}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              className={ICON_BUTTON}
              aria-label={t('people.next')}
              title={t('people.next')}
              disabled={data.nextOffset === null}
              onClick={() => data.nextOffset !== null && setOffset(data.nextOffset)}
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </span>
        </div>
      )}
      <PlatformAuditList />
    </div>
  );
}

/** The old row's columns: name and email, joined date, roles, schools and sign-in. */
function AccountSummary({ account: a, roles }: { account: Account; roles: RoleOption[] }) {
  const custom = roles.find((r) => r.id === a.customRoleId)?.name;
  return (
    <>
      <span className="grid min-w-0">
        <span className="truncate font-semibold text-kiwi-text text-sm">
          {a.displayName ?? t('adminUi.unnamed')}
        </span>
        <span className="truncate font-medium text-kiwi-muted text-xs">{a.email}</span>
      </span>
      <span className="font-medium text-[10px] text-kiwi-faint uppercase tracking-wide">
        {accountDate(a.createdAt)}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-1">
        {a.suspendedAt !== null && <Chip tone="rose">{t('people.suspended')}</Chip>}
        {a.platformRoles.map((r) => (
          <Chip key={r} tone="violet">
            {t(r === 'reviewer' ? 'admin.reviewer' : 'admin.operator')}
          </Chip>
        ))}
        {custom && <Chip tone="teal">{custom}</Chip>}
        {a.suspendedAt === null && a.platformRoles.length === 0 && !custom && (
          <Chip>{t('adminUi.member')}</Chip>
        )}
      </span>
      <span className="grid min-w-0 text-[11px] text-kiwi-muted">
        <span className="truncate font-medium text-kiwi-text-2">
          {t('adminUi.schoolCount', { count: a.schools.length })}
        </span>
        <span className="flex min-w-0 items-center gap-1 truncate">
          {a.signIn.includes('google') && <GoogleLogo />}
          {a.signIn.map((m) => t(m === 'google' ? 'people.google' : 'people.email')).join(', ')}
        </span>
      </span>
    </>
  );
}
