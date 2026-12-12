import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';

/**
 * A business's owners (Admin > Business): the people who manage its schools
 * from Settings, Business. Operators add them by their sign-in email.
 */
export function BusinessOwners({ businessId }: { businessId: string }) {
  const key = ['admin-business-owners', businessId];
  const client = useQueryClient();
  const owners = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api(routes.adminBusinessOwners, { params: { businessId }, signal }),
  });
  const done = () => void client.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (email: string) =>
      api(routes.addAdminBusinessOwner, { params: { businessId }, body: { email } }),
    onSettled: done,
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      api(routes.removeAdminBusinessOwner, { params: { businessId, userId } }),
    onSettled: done,
  });
  const [email, setEmail] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim()) add.mutate(email.trim(), { onSuccess: () => setEmail('') });
  };
  const error = owners.error ?? add.error ?? remove.error;
  return (
    <div className="grid basis-full gap-1.5 border-kiwi-border border-t pt-2 text-sm">
      <p className="font-medium">{t('admin.business.owners')}</p>
      <p className="text-kiwi-muted text-xs">{t('admin.business.ownersHint')}</p>
      {owners.data?.owners.length === 0 && (
        <p className="text-kiwi-muted text-xs">{t('admin.business.noOwners')}</p>
      )}
      <ul className="grid gap-0.5">
        {owners.data?.owners.map((o) => (
          <li key={o.userId} className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 truncate">
              {o.name ?? o.email}
              {o.name && <span className="text-kiwi-muted"> · {o.email}</span>}
            </span>
            <QuietButton
              className="text-kiwi-danger"
              disabled={remove.isPending}
              onClick={() => remove.mutate(o.userId)}
            >
              {t('admin.business.removeOwner')}
            </QuietButton>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Field
            label={t('admin.business.ownerEmail')}
            type="email"
            value={email}
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!email.trim() || add.isPending}>
          {t('admin.business.addOwner')}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(error)}
        </p>
      )}
    </div>
  );
}
