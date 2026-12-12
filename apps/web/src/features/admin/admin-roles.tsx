import { PERMISSION_KEYS, type Permission, type ResponseOf, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  GraduationCap,
  School,
  ScrollText,
  Sparkles,
  Users,
} from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { INPUT, LABEL, PRIMARY, SECONDARY, Switch } from './admin-kit';
import { useCreateRole, useSetGrants, useUpdateRole } from './use-people';

type CustomRole = ResponseOf<typeof routes.customRoles>['roles'][number];
type Tab = 'general' | 'permissions' | 'members';

const GROUPS: Record<string, { icon: LucideIcon; box: string }> = {
  school: {
    icon: School,
    box: 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
  },
  members: { icon: Users, box: 'bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300' },
  audit: {
    icon: ScrollText,
    box: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
  },
  billing: {
    icon: CreditCard,
    box: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  },
  ai: {
    icon: Sparkles,
    box: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
  },
  questions: {
    icon: BookOpen,
    box: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
  },
  tests: {
    icon: FileText,
    box: 'bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
  },
  students: {
    icon: GraduationCap,
    box: 'bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300',
  },
};

const groupOf = (p: Permission) => p.split('.')[0] ?? 'school';

/** The old permission list: grouped, collapsible, an icon, label, key and an Allowed switch per row. */
export function PermissionList({
  granted,
  readOnly,
  onToggle,
}: {
  granted: Set<Permission>;
  readOnly?: boolean;
  onToggle?: (p: Permission, on: boolean) => void;
}) {
  const [closed, setClosed] = useState(new Set<string>());
  const groups = [...new Set(PERMISSION_KEYS.map(groupOf))];
  return (
    <div className="grid gap-3">
      {groups.map((group) => {
        const open = !closed.has(group);
        const look = GROUPS[group] ?? GROUPS.school;
        const Icon = look?.icon ?? School;
        return (
          <div key={group} className="overflow-hidden rounded-2xl border border-kiwi-border">
            <button
              type="button"
              aria-expanded={open}
              onClick={() =>
                setClosed((was) => {
                  const next = new Set(was);
                  if (open) next.add(group);
                  else next.delete(group);
                  return next;
                })
              }
              className="flex w-full items-center justify-between gap-2 bg-kiwi-surface-muted px-4 py-3 text-left hover:bg-kiwi-hover"
            >
              <span className="font-bold text-kiwi-text text-xs">
                {t(`adminUi.permGroup.${group}` as 'adminUi.permGroup.school')}
              </span>
              {open ? (
                <ChevronDown aria-hidden="true" className="size-5 text-kiwi-faint" />
              ) : (
                <ChevronRight aria-hidden="true" className="size-5 text-kiwi-faint" />
              )}
            </button>
            {open && (
              <div className="divide-y divide-kiwi-border bg-kiwi-surface">
                {PERMISSION_KEYS.filter((p) => groupOf(p) === group).map((p) => {
                  const on = granted.has(p);
                  return (
                    <div key={p} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <span
                        className={`grid size-11 shrink-0 place-items-center rounded-xl ${look?.box}`}
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <label htmlFor={`perm-${p}`} className="grid min-w-0 flex-1">
                        <span className="font-bold text-kiwi-text text-sm">
                          {t(`platform.perm.${p}`)}
                        </span>
                        <span className="mt-1 truncate font-mono text-[10px] text-kiwi-faint">
                          {p}
                        </span>
                      </label>
                      <span className="flex shrink-0 items-center gap-3 self-end sm:self-center">
                        <span
                          className={`font-bold text-[10px] uppercase tracking-widest ${on ? 'text-emerald-600' : 'text-kiwi-faint'}`}
                        >
                          {t(on ? 'platform.perm.yes' : 'adminUi.roles.denied')}
                        </span>
                        <Switch
                          id={`perm-${p}`}
                          checked={on}
                          disabled={readOnly}
                          onChange={(e) => onToggle?.(p, e.target.checked)}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A custom role's tabs: rename it, choose its permissions, see how many people have it. */
export function CustomRoleDetail({ role, tab }: { role: CustomRole; tab: Tab }) {
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [granted, setGranted] = useState(new Set<Permission>(role.permissions));
  const update = useUpdateRole(role.id);
  const grants = useSetGrants(role.id);
  const detailsChanged =
    name.trim() !== role.name || description.trim() !== (role.description ?? '');
  const grantsChanged =
    granted.size !== role.permissions.length || role.permissions.some((p) => !granted.has(p));
  const nameId = useId();
  const descId = useId();

  if (tab === 'general') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (detailsChanged && name.trim()) {
        update.mutate({ name: name.trim(), description: description.trim() || null });
      }
    };
    return (
      <form onSubmit={submit} className="grid max-w-lg gap-4">
        <p className="font-bold text-[10px] text-kiwi-muted">{t('adminUi.roles.generalHint')}</p>
        <div className="grid gap-1">
          <label htmlFor={nameId} className={LABEL}>
            {t('people.roleName')}
          </label>
          <input
            id={nameId}
            className={`${INPUT} font-bold text-sm`}
            value={name}
            maxLength={60}
            required
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={descId} className={LABEL}>
            {t('people.roleDescription')}
          </label>
          <textarea
            id={descId}
            rows={4}
            className={`${INPUT} h-auto min-h-[100px] resize-y py-2.5`}
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className={`${PRIMARY} justify-self-start bg-violet-600 hover:bg-violet-700 dark:bg-violet-500 dark:text-white`}
          disabled={!detailsChanged || !name.trim() || update.isPending}
        >
          {t('adminUi.roles.saveChanges')}
        </button>
        {update.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(update.error)}
          </p>
        )}
      </form>
    );
  }
  if (tab === 'members') {
    return (
      <div className="flex max-w-3xl flex-col items-center gap-1 rounded-2xl border border-kiwi-border border-dashed py-16 text-center">
        <p className="font-bold text-kiwi-text-2 text-sm">
          {t('adminUi.roles.memberCount', { count: role.members })}
        </p>
        <p className="text-kiwi-muted text-xs">{t('adminUi.roles.membersHint')}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <p className={LABEL}>{t('people.grants', { members: role.members })}</p>
      <PermissionList
        granted={granted}
        onToggle={(p, on) =>
          setGranted((was) => {
            const next = new Set(was);
            if (on) next.add(p);
            else next.delete(p);
            return next;
          })
        }
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {grants.error && (
          <span role="alert" className="text-kiwi-danger text-sm">
            {failureText(grants.error)}
          </span>
        )}
        <button
          type="button"
          className={SECONDARY}
          disabled={!grantsChanged}
          onClick={() => setGranted(new Set(role.permissions))}
        >
          {t('adminUi.roles.undo')}
        </button>
        <button
          type="button"
          className={PRIMARY}
          disabled={!grantsChanged || grants.isPending}
          onClick={() => grants.mutate([...granted])}
        >
          {t('people.saveGrants')}
        </button>
      </div>
    </div>
  );
}

/** The old "Create role" modal. */
export function CreateRoleDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const create = useCreateRole();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const titleId = useId();
  const nameId = useId();
  const descId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), description: description.trim() || null },
      { onSuccess: (res) => onCreated((res as { id: string }).id) },
    );
  };
  return (
    <Dialog onClose={onClose} labelledBy={titleId} closeOnBackdrop>
      <form
        onSubmit={submit}
        className="grid w-full max-w-sm gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-xl"
      >
        <h2 id={titleId} className="font-semibold text-lg tracking-tight">
          {t('adminUi.roles.newRole')}
        </h2>
        <div className="grid gap-1">
          <label htmlFor={nameId} className={LABEL}>
            {t('people.roleName')}
          </label>
          <input
            id={nameId}
            className={INPUT}
            value={name}
            maxLength={60}
            required
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={descId} className={LABEL}>
            {t('people.roleDescription')}
          </label>
          <input
            id={descId}
            className={INPUT}
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {create.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(create.error)}
          </p>
        )}
        <div className="flex gap-3">
          <button type="button" className={`${SECONDARY} flex-1`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={`${PRIMARY} flex-1`}
            disabled={!name.trim() || create.isPending}
          >
            {t('adminUi.create')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Copies a role (built-in or custom) into a new custom role with the same permissions. */
export function useDuplicateRole() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      name: string;
      description?: string | null;
      permissions: readonly Permission[];
    }) => {
      const { id } = await api(routes.createCustomRole, {
        body: {
          name: t('adminUi.roles.copyName', { name: v.name }).slice(0, 60),
          description: v.description ?? null,
        },
      });
      await api(routes.setCustomRoleGrants, {
        params: { roleId: id },
        body: { permissions: [...v.permissions] },
      });
      return id;
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['custom-roles'] });
      void client.invalidateQueries({ queryKey: ['platform-audit'] });
    },
  });
}
