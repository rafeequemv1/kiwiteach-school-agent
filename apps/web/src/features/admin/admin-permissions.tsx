import { PERMISSION_MATRIX, type Permission, ROLES } from '@kiwiteach/shared';
import { Check, Minus } from 'lucide-react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { CustomRoles } from './admin-roles';
import { usePlatformAudit } from './use-platform-settings';

const PERMISSIONS = Object.keys(PERMISSION_MATRIX) as Permission[];

/** Admin → Roles & permissions: the built-in roles (set in code) and custom roles. */
export function AdminPermissions() {
  return (
    <>
      <BuiltInRoles />
      <CustomRoles />
    </>
  );
}

function BuiltInRoles() {
  return (
    <Card title={t('platform.perm.title')}>
      <p className="text-kiwi-muted text-sm">{t('platform.perm.hint')}</p>
      <div className="overflow-x-auto rounded-xl border border-kiwi-border">
        <table className="w-full min-w-[34rem] text-sm">
          <thead className="text-kiwi-muted text-xs">
            <tr className="border-kiwi-border border-b text-left">
              <th className="px-3 py-2 font-medium">{t('platform.perm.permission')}</th>
              {ROLES.map((role) => (
                <th key={role} className="px-3 py-2 text-center font-medium">
                  {t(`role.${role}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p} className="border-kiwi-border border-b last:border-0">
                <td className="px-3 py-2">
                  <span className="block">{t(`platform.perm.${p}`)}</span>
                  <code className="text-kiwi-muted text-xs">{p}</code>
                </td>
                {ROLES.map((role) => {
                  const yes = PERMISSION_MATRIX[p].includes(role);
                  const Icon = yes ? Check : Minus;
                  return (
                    <td key={role} className="px-3 py-2 text-center">
                      <Icon
                        role="img"
                        aria-label={t(yes ? 'platform.perm.yes' : 'platform.perm.no')}
                        className={`inline size-4 ${yes ? 'text-emerald-600' : 'text-kiwi-faint'}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** The latest changes operators made outside any school (roles, branding, models, prompts). */
export function PlatformAuditList() {
  const audit = usePlatformAudit();
  return (
    <Card title={t('platform.audit.title')}>
      {audit.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(audit.error)}
        </p>
      )}
      {audit.data?.entries.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('platform.audit.none')}</p>
      )}
      <ul className="grid gap-1 text-sm">
        {audit.data?.entries.map((e) => (
          <li key={e.id} className="flex flex-wrap justify-between gap-x-3">
            <span>{t('platform.audit.row', { action: e.action, actor: e.actorName ?? '—' })}</span>
            <time
              className="text-kiwi-muted text-xs"
              dateTime={new Date(e.createdAt * 1000).toISOString()}
            >
              {new Date(e.createdAt * 1000).toLocaleString('en-IN')}
            </time>
          </li>
        ))}
      </ul>
    </Card>
  );
}
