import {
  ACCOUNT_FILTERS,
  ACCOUNTS_PAGE,
  type AccountFilter,
  type ResponseOf,
  type routes,
} from '@kiwiteach/shared';
import { ChevronDown, ChevronLeft, ChevronRight, UserX } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { GoogleLogo } from '../../ui/google-logo';
import { failureText } from '../review/errors';
import { AccountControls, accountDate } from './admin-account';
import { AdminLoading, Chip, EmptyState, ICON_BUTTON, INPUT } from './admin-kit';
import { UserSummary } from './signup-chart';
import { useAccounts, useCustomRoles } from './use-people';

type Account = ResponseOf<typeof routes.adminAccounts>['accounts'][number];
type RoleOption = { id: string; name: string };

/** Admin > Users, totals and daily signups, then every account, newest first. */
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
      <UserSummary />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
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
          className={INPUT}
        >
          {ACCOUNT_FILTERS.map((f) => (
            <option key={f} value={f}>
              {t(`people.show.${f}`)}
            </option>
          ))}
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
              className="grid w-full min-w-0 grid-cols-1 items-center gap-3 p-3 text-left md:grid-cols-[2fr_1fr_1fr_1fr_auto]"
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
    </div>
  );
}

/** One row: who they are, account type and roles, joined, and last active. */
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
      <span className="flex min-w-0 flex-wrap items-center gap-1">
        <Chip>{t(`people.type.${a.accountType ?? 'unset'}`)}</Chip>
        {a.suspendedAt !== null && <Chip tone="rose">{t('people.suspended')}</Chip>}
        {a.platformRoles.map((r) => (
          <Chip key={r} tone="violet">
            {t(r === 'reviewer' ? 'admin.reviewer' : 'admin.operator')}
          </Chip>
        ))}
        {custom && <Chip tone="teal">{custom}</Chip>}
      </span>
      <span className="flex items-center gap-1.5 text-kiwi-muted text-xs">
        {a.signIn.includes('google') && <GoogleLogo />}
        {t('people.joined', { date: accountDate(a.createdAt) })}
      </span>
      <span className="text-kiwi-muted text-xs">
        {a.lastSeenAt === null
          ? t('people.signedOut')
          : t('people.lastSeen', { date: accountDate(a.lastSeenAt) })}
      </span>
    </>
  );
}
