import {
  ACCOUNT_FILTERS,
  ACCOUNTS_PAGE,
  type AccountFilter,
  type ResponseOf,
  type routes,
} from '@kiwiteach/shared';
import { ChevronDown, UserX } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { GoogleLogo } from '../../ui/google-logo';
import { failureText } from '../review/errors';
import { AccountControls, accountDate } from './admin-account';
import { AdminLoading, Chip, EmptyState, INPUT, PANEL, TH, THEAD } from './admin-kit';
import { Pager } from './pager';
import { UserSummary } from './signup-chart';
import { useAccounts, useCustomRoles } from './use-people';

type Account = ResponseOf<typeof routes.adminAccounts>['accounts'][number];
type RoleOption = { id: string; name: string };

const COLUMNS = [
  'name',
  'email',
  'role',
  'exam',
  'year',
  'classes',
  'subjects',
  'joined',
  'seen',
  'more',
] as const;

/** Admin > Users, totals and daily signups, then every account in one sheet, newest first. */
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
      {data && data.accounts.length > 0 && (
        <div className={`${PANEL} overflow-x-auto`}>
          <table className="w-full min-w-5xl border-collapse text-left text-xs">
            <thead className={THEAD}>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} scope="col" className={`${TH} whitespace-nowrap px-3 py-2`}>
                    {t(`people.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.accounts.map((a) => (
                <AccountRow
                  key={a.id}
                  account={a}
                  roles={roles.data?.roles ?? []}
                  open={open === a.id}
                  onToggle={() => setOpen(open === a.id ? null : a.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager
        offset={offset}
        shown={data?.accounts.length ?? 0}
        total={data?.total ?? 0}
        size={ACCOUNTS_PAGE}
        onOffset={setOffset}
      />
    </div>
  );
}

const CELL =
  'whitespace-nowrap border-kiwi-border border-t border-l px-3 py-1.5 align-middle first:border-l-0';

/** One line of the sheet, and its controls under it when opened. */
function AccountRow({
  account: a,
  roles,
  open,
  onToggle,
}: {
  account: Account;
  roles: RoleOption[];
  open: boolean;
  onToggle: () => void;
}) {
  const custom = roles.find((r) => r.id === a.customRoleId)?.name;
  const name = a.displayName ?? t('adminUi.unnamed');
  const { answers } = a;
  const student = a.accountType === 'student';
  const teacher = a.accountType === 'teacher';
  /** What they answered; "Not answered" only where the question applies to them. */
  const cell = (applies: boolean, text: string | undefined) =>
    applies ? text || <span className="text-kiwi-faint">{t('people.notAnswered')}</span> : null;
  return (
    <>
      <tr className={open ? 'bg-kiwi-surface-muted' : 'hover:bg-kiwi-hover'}>
        <td className={CELL}>
          <span className="font-semibold text-kiwi-text">{name}</span>
        </td>
        <td className={CELL}>
          <span className="flex items-center gap-2">
            {a.email}
            {a.signIn.includes('google') && <GoogleLogo />}
          </span>
        </td>
        <td className={CELL}>
          <span className="flex items-center gap-1">
            <Chip tone={student ? 'violet' : teacher ? 'teal' : undefined}>
              {t(`people.type.${a.accountType ?? 'unset'}`)}
            </Chip>
            {a.suspendedAt !== null && <Chip tone="rose">{t('people.suspended')}</Chip>}
            {a.platformRoles.map((r) => (
              <Chip key={r}>{t(r === 'reviewer' ? 'admin.reviewer' : 'admin.operator')}</Chip>
            ))}
            {custom && <Chip>{custom}</Chip>}
          </span>
        </td>
        <td className={CELL}>
          {cell(student, answers?.exams.map((id) => t(`onboarding.exam.${id}`)).join(', '))}
        </td>
        <td className={`${CELL} tabular-nums`}>
          {cell(
            student,
            answers?.exams.length
              ? String(answers.targetYear ?? t('onboarding.notSure'))
              : undefined,
          )}
        </td>
        <td className={CELL}>
          {cell(teacher, answers?.classes.map((id) => t(`onboarding.class.${id}`)).join(', '))}
        </td>
        <td className={CELL}>
          {cell(teacher, answers?.subjects.map((id) => t(`onboarding.subject.${id}`)).join(', '))}
        </td>
        <td className={`${CELL} text-kiwi-muted tabular-nums`}>{accountDate(a.createdAt)}</td>
        <td className={`${CELL} text-kiwi-muted tabular-nums`}>
          {a.lastSeenAt === null ? t('people.signedOut') : accountDate(a.lastSeenAt)}
        </td>
        <td className={CELL}>
          <button
            type="button"
            aria-expanded={open}
            aria-label={t('people.manage', { name })}
            onClick={onToggle}
            className="grid size-7 place-items-center rounded-md hover:bg-kiwi-hover focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={COLUMNS.length} className="p-0">
            <AccountControls
              key={`${a.platformRoles.join()}${a.customRoleId}${a.suspendedAt}`}
              account={a}
              roles={roles}
            />
          </td>
        </tr>
      )}
    </>
  );
}
