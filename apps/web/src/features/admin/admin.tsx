import { PLATFORM_ROLES, type PlatformRole } from '@kiwiteach/shared';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { pathForSection, usePath } from '../shell/route';
import { AdminAiModels } from './admin-ai-models';
import { AdminBilling } from './admin-billing';
import { AdminBlog } from './admin-blog';
import { AdminBlueprints } from './admin-blueprints';
import { AdminBranding } from './admin-branding';
import { AdminMockTests, AdminOverview } from './admin-extras';
import { AdminPermissions, PlatformAuditList } from './admin-permissions';
import { AdminPrompts } from './admin-prompts';
import { AdminSchools } from './admin-schools';
import { useAdminUsers, useSetRoles } from './use-admin';

const TABS = [
  'overview',
  'schools',
  'billing',
  'users',
  'permissions',
  'branding',
  'ai',
  'prompts',
  'mock',
  'blueprints',
  'blog',
] as const;
type Tab = (typeof TABS)[number];

/** The platform admin pages, for KiwiTeach operators. */
export function Admin() {
  const [tab, setTab] = useState<Tab>('overview');
  const [, navigate] = usePath();
  return (
    <div
      className={`mx-auto grid w-full ${tab === 'blog' ? 'max-w-6xl' : 'max-w-4xl'} grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6`}
    >
      <h1 className="font-semibold text-xl tracking-tight">{t('section.admin')}</h1>
      <div role="tablist" className="flex flex-wrap gap-1 border-kiwi-border border-b">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-3 py-2 font-medium text-sm ${
              tab === id
                ? 'border-brand-500 text-kiwi-text'
                : 'border-transparent text-kiwi-muted hover:text-kiwi-text'
            }`}
          >
            {t(`admin.tab.${id}`)}
          </button>
        ))}
      </div>
      {tab === 'overview' ? (
        <AdminOverview />
      ) : tab === 'schools' ? (
        <AdminSchools />
      ) : tab === 'billing' ? (
        <AdminBilling />
      ) : tab === 'users' ? (
        <StaffRoles />
      ) : tab === 'permissions' ? (
        <AdminPermissions />
      ) : tab === 'branding' ? (
        <AdminBranding />
      ) : tab === 'ai' ? (
        <AdminAiModels />
      ) : tab === 'prompts' ? (
        <AdminPrompts />
      ) : tab === 'blueprints' ? (
        <AdminBlueprints />
      ) : tab === 'blog' ? (
        <AdminBlog />
      ) : (
        <AdminMockTests />
      )}
      <Card title={t('admin.approvals')}>
        <p className="text-kiwi-muted text-sm">{t('admin.approvalsHint')}</p>
        <QuietButton
          className="justify-self-start border border-kiwi-border"
          onClick={() => navigate(pathForSection('question-bank-review'))}
        >
          {t('admin.openApprovals')}
        </QuietButton>
      </Card>
    </div>
  );
}

function StaffRoles() {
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
