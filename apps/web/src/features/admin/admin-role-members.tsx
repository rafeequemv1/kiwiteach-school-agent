import { Search, UserMinus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { AdminLoading, Chip, LABEL, PRIMARY, SECONDARY } from './admin-kit';
import { useAccounts, useAssignCustomRole, useRoleMembers } from './use-people';

const SEARCH =
  'w-full rounded-xl border border-kiwi-border bg-kiwi-surface-muted py-2.5 pr-3 pl-10 font-bold text-xs outline-none placeholder:font-medium placeholder:text-kiwi-faint focus:border-violet-500';

/**
 * The old "Manage members" tab: search the people who hold the role. A
 * custom role also gives and takes the role here; a built-in school role
 * lists who has it in which school (it changes in that school's members).
 */
export function RoleMembers({ role, custom }: { role: string; custom: boolean }) {
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const members = useRoleMembers(role, q.trim(), offset);
  const assign = useAssignCustomRole();
  const list = members.data?.members ?? [];
  return (
    <div className="grid max-w-3xl gap-4">
      {!custom && (
        <div className="rounded-xl border border-amber-100 bg-amber-50/80 p-4 text-amber-900 text-xs leading-relaxed dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
          <p className="mb-2 font-black text-[10px] text-amber-800 uppercase tracking-widest dark:text-amber-300">
            {t('adminUi.members.schoolRole')}
          </p>
          {t('adminUi.members.schoolRoleHint')}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-kiwi-faint"
          />
          <input
            type="search"
            aria-label={t('adminUi.members.search')}
            placeholder={t('adminUi.members.search')}
            className={SEARCH}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOffset(0);
            }}
          />
        </div>
        {custom && (
          <button type="button" className={PRIMARY} onClick={() => setAdding((v) => !v)}>
            {adding ? (
              <X aria-hidden="true" className="size-3.5" />
            ) : (
              <UserPlus aria-hidden="true" className="size-3.5" />
            )}
            {t(adding ? 'adminUi.members.doneAdding' : 'adminUi.members.add')}
          </button>
        )}
      </div>
      {custom && adding && <AddMember roleId={role} />}
      {members.data && (
        <p className={LABEL}>{t('adminUi.members.count', { count: members.data.total })}</p>
      )}
      {(members.error ?? assign.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(members.error ?? assign.error)}
        </p>
      )}
      {members.isPending ? (
        <AdminLoading>{t('common.loading')}</AdminLoading>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-kiwi-border border-dashed py-16 text-center">
          <p className="font-bold text-kiwi-text-2 text-sm">{t('adminUi.members.none')}</p>
          <p className="mt-1 text-kiwi-muted text-xs">
            {t(custom ? 'adminUi.members.noneCustom' : 'adminUi.members.noneBuiltIn')}
          </p>
        </div>
      ) : (
        <ul aria-label={t('adminUi.roles.members')} className="grid gap-2">
          {list.map((u) => (
            <li
              key={u.userId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface-muted/50 px-4 py-3"
            >
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="truncate font-black text-kiwi-text text-sm">
                  {u.displayName || t('adminUi.members.unnamed')}
                </p>
                <p className="truncate text-kiwi-muted text-xs">{u.email}</p>
                {u.schools.length > 0 && (
                  <span className="flex flex-wrap gap-1">
                    {u.schools.map((s) => (
                      <Chip key={s.id} tone={s.status === 'active' ? 'violet' : 'neutral'}>
                        {s.name}
                      </Chip>
                    ))}
                  </span>
                )}
              </div>
              <span className="shrink-0 font-black text-[10px] text-kiwi-faint uppercase tracking-widest">
                {new Date(u.createdAt * 1000).toLocaleDateString('en-IN')}
              </span>
              {custom && (
                <button
                  type="button"
                  className={`${SECONDARY} hover:border-rose-300 hover:text-rose-600`}
                  aria-label={t('adminUi.members.remove', { name: u.displayName || u.email })}
                  disabled={assign.isPending}
                  onClick={() => assign.mutate({ userId: u.userId, roleId: null })}
                >
                  <UserMinus aria-hidden="true" className="size-3.5" />
                  {t('adminUi.members.removeShort')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {members.data && (offset > 0 || members.data.nextOffset !== null) && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className={SECONDARY}
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 50))}
          >
            {t('adminUi.members.prev')}
          </button>
          <button
            type="button"
            className={SECONDARY}
            disabled={members.data.nextOffset === null}
            onClick={() => setOffset(members.data?.nextOffset ?? offset)}
          >
            {t('adminUi.members.next')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Find any account by name or email and give it this custom role. */
function AddMember({ roleId }: { roleId: string }) {
  const [q, setQ] = useState('');
  const accounts = useAccounts(q.trim(), 'all', 0);
  const assign = useAssignCustomRole();
  const found = q.trim() ? (accounts.data?.accounts ?? []).slice(0, 8) : [];
  return (
    <div className="grid gap-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-400/30 dark:bg-violet-400/5">
      <p className={LABEL}>{t('adminUi.members.addTitle')}</p>
      <input
        type="search"
        aria-label={t('adminUi.members.findAccount')}
        placeholder={t('adminUi.members.findAccount')}
        className={`${SEARCH} pl-3`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <p className="text-[10px] text-kiwi-muted">{t('adminUi.members.oneRole')}</p>
      {assign.error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(assign.error)}
        </p>
      )}
      <ul className="grid gap-1">
        {found.map((a) => {
          const has = a.customRoleId === roleId;
          return (
            <li
              key={a.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-kiwi-surface px-3 py-2"
            >
              <span className="grid min-w-0">
                <span className="truncate font-bold text-xs">{a.displayName || a.email}</span>
                {a.displayName && (
                  <span className="truncate text-[10px] text-kiwi-muted">{a.email}</span>
                )}
              </span>
              <button
                type="button"
                className={`${PRIMARY} h-8`}
                disabled={has || assign.isPending}
                aria-label={t('adminUi.members.give', { name: a.displayName || a.email })}
                onClick={() => assign.mutate({ userId: a.id, roleId })}
              >
                {t(has ? 'adminUi.members.has' : 'adminUi.members.giveShort')}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
