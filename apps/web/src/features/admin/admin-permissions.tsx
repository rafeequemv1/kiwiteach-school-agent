import { PERMISSION_MATRIX, type Permission, ROLES } from '@kiwiteach/shared';
import { Copy, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import {
  AdminSection,
  Chip,
  ConfirmDelete,
  LABEL,
  PANEL,
  PRIMARY,
  SECONDARY,
  SegmentedTabs,
} from './admin-kit';
import { RoleMembers } from './admin-role-members';
import {
  CreateRoleDialog,
  CustomRoleDetail,
  PermissionList,
  useDuplicateRole,
} from './admin-roles';
import { useCustomRoles, useDeleteRole } from './use-people';
import { usePlatformAudit } from './use-platform-settings';

type Tab = 'general' | 'permissions' | 'members';
/** The role picked in the list: a built-in school role or a custom role's id. */
type Pick = { kind: 'builtin'; role: (typeof ROLES)[number] } | { kind: 'custom'; id: string };

const builtInGrants = (role: (typeof ROLES)[number]) =>
  (Object.keys(PERMISSION_MATRIX) as Permission[]).filter((p) =>
    (PERMISSION_MATRIX[p] as readonly string[]).includes(role),
  );

/**
 * Admin → Roles & permissions, laid out like the old page: the role list on
 * the left (built-in roles are presets that cannot be changed or deleted),
 * and the chosen role's General, Permissions and Members tabs on the right.
 */
export function AdminPermissions() {
  return (
    <div className="grid min-w-0 gap-4">
      <RolesPanel />
      <PlatformAuditList />
    </div>
  );
}

function RolesPanel() {
  const roles = useCustomRoles();
  const [pick, setPick] = useState<Pick>({ kind: 'builtin', role: 'owner' });
  const [tab, setTab] = useState<Tab>('permissions');
  const [creating, setCreating] = useState(false);
  const duplicate = useDuplicateRole();
  const custom = roles.data?.roles ?? [];
  const chosen = pick.kind === 'custom' ? custom.find((r) => r.id === pick.id) : undefined;
  const select = (next: Pick, nextTab: Tab = 'permissions') => {
    setPick(next);
    setTab(nextTab);
  };
  const tabs = [
    { id: 'general', label: t('adminUi.roles.general') },
    { id: 'permissions', label: t('adminUi.roles.permissions') },
    { id: 'members', label: t('adminUi.roles.members') },
  ] as const;

  return (
    <div className={`${PANEL} flex min-h-[34rem] flex-col overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-kiwi-border border-b px-4 py-3">
        <p className="min-w-0 flex-1 text-[11px] text-kiwi-muted">{t('adminUi.roles.hint')}</p>
        <button
          type="button"
          className={SECONDARY}
          disabled={roles.isFetching}
          onClick={() => void roles.refetch()}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          {t('adminUi.refresh')}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col border-kiwi-border border-b bg-kiwi-surface-muted/50 lg:w-[280px] lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between gap-2 border-kiwi-border border-b px-3 py-2.5">
            <span className={LABEL}>{t('adminUi.roles.list')}</span>
            <button type="button" className={`${PRIMARY} h-8`} onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-3.5" />
              {t('people.createRole')}
            </button>
          </div>
          <div className="grid content-start gap-2 p-2">
            <p className={`${LABEL} px-1 pt-1`}>{t('adminUi.roles.builtIn')}</p>
            {ROLES.map((role) => (
              <RoleItem
                key={role}
                active={pick.kind === 'builtin' && pick.role === role}
                name={t(`role.${role}`)}
                slug={role}
                preset
                onSelect={() => select({ kind: 'builtin', role })}
                onDuplicate={() =>
                  duplicate.mutate(
                    { name: t(`role.${role}`), permissions: builtInGrants(role) },
                    { onSuccess: (id) => select({ kind: 'custom', id }) },
                  )
                }
              />
            ))}
            <p className={`${LABEL} px-1 pt-2`}>{t('people.customRoles')}</p>
            {roles.error && (
              <p role="alert" className="px-1 text-kiwi-danger text-xs">
                {failureText(roles.error)}
              </p>
            )}
            {roles.data && custom.length === 0 && (
              <p className="px-1 text-[11px] text-kiwi-muted">{t('people.noCustomRoles')}</p>
            )}
            {custom.map((r) => (
              <CustomRoleItem
                key={r.id}
                role={r}
                active={pick.kind === 'custom' && pick.id === r.id}
                onSelect={() => select({ kind: 'custom', id: r.id })}
                onDuplicate={() =>
                  duplicate.mutate(
                    { name: r.name, description: r.description, permissions: r.permissions },
                    { onSuccess: (id) => select({ kind: 'custom', id }) },
                  )
                }
                onDeleted={() => select({ kind: 'builtin', role: 'owner' })}
              />
            ))}
            {duplicate.error && (
              <p role="alert" className="px-1 text-kiwi-danger text-xs">
                {failureText(duplicate.error)}
              </p>
            )}
          </div>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="border-kiwi-border border-b px-4 pt-3 pb-3">
            <SegmentedTabs
              tabs={tabs}
              value={tab}
              onChange={setTab}
              label={t('adminUi.roles.tabs')}
            />
          </div>
          <div className="min-w-0 flex-1 p-4">
            {pick.kind === 'builtin' && <BuiltInDetail role={pick.role} tab={tab} />}
            {chosen && (
              <CustomRoleDetail
                key={`${chosen.id}${chosen.name}${chosen.description}${chosen.permissions.join()}`}
                role={chosen}
                tab={tab}
              />
            )}
          </div>
        </main>
      </div>
      {creating && (
        <CreateRoleDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            select({ kind: 'custom', id });
          }}
        />
      )}
    </div>
  );
}

function RoleItem({
  active,
  name,
  slug,
  preset,
  note,
  onSelect,
  onDuplicate,
  onDelete,
}: {
  active: boolean;
  name: string;
  slug: string;
  preset?: boolean;
  note?: string;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete?: () => void;
}) {
  return (
    <div
      className={`group flex items-start gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
        active
          ? 'border-violet-500 bg-violet-50/90 shadow-sm ring-1 ring-violet-200 dark:bg-violet-400/10 dark:ring-violet-400/30'
          : 'border-kiwi-border bg-kiwi-surface hover:border-kiwi-border-strong'
      }`}
    >
      <button
        type="button"
        aria-current={active || undefined}
        onClick={onSelect}
        className="grid min-w-0 flex-1 text-left"
      >
        <span className="truncate font-bold text-kiwi-text text-xs">{name}</span>
        <span className="truncate font-mono text-[10px] text-kiwi-muted">{slug}</span>
        {preset && (
          <span className="mt-1 font-bold text-[8px] text-violet-600/80 uppercase tracking-wider dark:text-violet-300">
            {t('adminUi.roles.preset')}
          </span>
        )}
        {note && <span className="mt-1 text-[10px] text-kiwi-muted">{note}</span>}
      </button>
      <span className="flex shrink-0 gap-0.5 opacity-80 group-hover:opacity-100">
        <button
          type="button"
          title={t('adminUi.roles.duplicate', { name })}
          aria-label={t('adminUi.roles.duplicate', { name })}
          onClick={onDuplicate}
          className="rounded-lg p-1.5 text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text"
        >
          <Copy aria-hidden="true" className="size-4" />
        </button>
        {onDelete && (
          <button
            type="button"
            title={t('people.deleteRole')}
            aria-label={t('people.deleteRole')}
            onClick={onDelete}
            className="rounded-lg p-1.5 text-kiwi-faint hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-400/10"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        )}
      </span>
    </div>
  );
}

function CustomRoleItem({
  role,
  active,
  onSelect,
  onDuplicate,
  onDeleted,
}: {
  role: { id: string; name: string; members: number };
  active: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDeleted: () => void;
}) {
  const remove = useDeleteRole(role.id);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <RoleItem
        active={active}
        name={role.name}
        slug={role.id.slice(0, 8)}
        note={t('adminUi.roles.memberCount', { count: role.members })}
        onSelect={onSelect}
        onDuplicate={onDuplicate}
        onDelete={() => {
          remove.reset();
          setConfirming(true);
        }}
      />
      {confirming && (
        <ConfirmDelete
          name={role.name}
          kind={t('adminUi.kind.role')}
          warning={
            role.members > 0 ? t('adminUi.role.membersWarning', { count: role.members }) : undefined
          }
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(undefined, {
              onSuccess: () => {
                setConfirming(false);
                onDeleted();
              },
            })
          }
        />
      )}
      {remove.error && !confirming && (
        <p role="alert" className="px-1 text-kiwi-danger text-xs">
          {failureText(remove.error)}
        </p>
      )}
    </>
  );
}

function BuiltInDetail({ role, tab }: { role: (typeof ROLES)[number]; tab: Tab }) {
  const granted = new Set(builtInGrants(role));
  if (tab === 'general') {
    return (
      <div className="grid max-w-lg gap-3 text-sm">
        <p className="font-bold text-[10px] text-kiwi-muted">{t('adminUi.roles.presetHint')}</p>
        <p className={LABEL}>{t('people.roleName')}</p>
        <p className="font-bold">{t(`role.${role}`)}</p>
        <p className="font-mono text-[10px] text-kiwi-faint">slug: {role}</p>
      </div>
    );
  }
  if (tab === 'members') {
    return <RoleMembers key={role} role={role} custom={false} />;
  }
  return (
    <div className="grid gap-4">
      <p className="text-kiwi-muted text-xs">{t('platform.perm.hint')}</p>
      <p className={LABEL}>
        {t('adminUi.roles.accessFor')}{' '}
        <span className="text-violet-700 dark:text-violet-300">{t(`role.${role}`)}</span>
      </p>
      <PermissionList granted={granted} readOnly />
    </div>
  );
}

/** The latest changes operators made outside any school (roles, models, prompts). */
function PlatformAuditList() {
  const audit = usePlatformAudit();
  return (
    <AdminSection title={t('platform.audit.title')}>
      {audit.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(audit.error)}
        </p>
      )}
      {audit.data?.entries.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('platform.audit.none')}</p>
      )}
      <ul className="grid divide-y divide-kiwi-border text-[12px]">
        {audit.data?.entries.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
            <span className="flex min-w-0 items-center gap-2">
              <Chip>{e.action}</Chip>
              <span className="truncate text-kiwi-text-2">{e.actorName ?? '—'}</span>
            </span>
            <time
              className="font-medium text-[10px] text-kiwi-faint uppercase tracking-wide"
              dateTime={new Date(e.createdAt * 1000).toISOString()}
            >
              {new Date(e.createdAt * 1000).toLocaleString('en-IN')}
            </time>
          </li>
        ))}
      </ul>
    </AdminSection>
  );
}
