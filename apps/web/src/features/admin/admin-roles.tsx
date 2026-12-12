import { PERMISSION_KEYS, type Permission, type ResponseOf, type routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import {
  useCreateRole,
  useCustomRoles,
  useDeleteRole,
  useSetGrants,
  useUpdateRole,
} from './use-people';

type CustomRole = ResponseOf<typeof routes.customRoles>['roles'][number];

/** Custom roles: named sets of permissions given to people in Admin > Users. */
export function CustomRoles() {
  const roles = useCustomRoles();
  const create = useCreateRole();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), description: description.trim() || null },
      {
        onSuccess: () => {
          setName('');
          setDescription('');
        },
      },
    );
  };
  return (
    <Card title={t('people.customRoles')}>
      <p className="text-kiwi-muted text-sm">{t('people.customRolesHint')}</p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label={t('people.roleName')}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="min-w-0 flex-[2] basis-56">
          <Field
            label={t('people.roleDescription')}
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!name.trim() || create.isPending}>
          {t('people.createRole')}
        </Button>
      </form>
      {create.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(create.error)}
        </p>
      )}
      {roles.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(roles.error)}
        </p>
      )}
      {roles.data?.roles.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('people.noCustomRoles')}</p>
      )}
      <ul className="grid gap-3">
        {roles.data?.roles.map((r) => (
          <RoleEditor key={`${r.id}${r.name}${r.description}${r.permissions.join()}`} role={r} />
        ))}
      </ul>
    </Card>
  );
}

function RoleEditor({ role }: { role: CustomRole }) {
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [granted, setGranted] = useState(new Set<Permission>(role.permissions));
  const update = useUpdateRole(role.id);
  const grants = useSetGrants(role.id);
  const remove = useDeleteRole(role.id);
  const detailsChanged =
    name.trim() !== role.name || description.trim() !== (role.description ?? '');
  const grantsChanged =
    granted.size !== role.permissions.length || role.permissions.some((p) => !granted.has(p));
  const error = update.error ?? grants.error ?? remove.error;
  return (
    <li className="grid gap-3 rounded-xl border border-kiwi-border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label={t('people.roleName')}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="min-w-0 flex-[2] basis-56">
          <Field
            label={t('people.roleDescription')}
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button
          disabled={!detailsChanged || !name.trim() || update.isPending}
          onClick={() =>
            update.mutate({ name: name.trim(), description: description.trim() || null })
          }
        >
          {t('people.saveRole')}
        </Button>
      </div>
      <fieldset className="grid gap-1">
        <legend className="mb-1 font-medium text-sm">
          {t('people.grants', { members: role.members })}
        </legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {PERMISSION_KEYS.map((p) => (
            <label key={p} className="flex min-w-0 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={granted.has(p)}
                onChange={(e) =>
                  setGranted((was) => {
                    const next = new Set(was);
                    if (e.target.checked) next.add(p);
                    else next.delete(p);
                    return next;
                  })
                }
              />
              <span className="truncate">{t(`platform.perm.${p}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={!grantsChanged || grants.isPending}
          onClick={() => grants.mutate([...granted])}
        >
          {t('people.saveGrants')}
        </Button>
        <QuietButton
          className="text-kiwi-danger"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(t('people.deleteRoleConfirm', { name: role.name }))) remove.mutate();
          }}
        >
          {t('people.deleteRole')}
        </QuietButton>
      </div>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
    </li>
  );
}
