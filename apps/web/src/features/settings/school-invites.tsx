import type { Role } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { Card } from './box';
import { UpgradeLink } from './upgrade-link';
import {
  useAcceptInvite,
  useCancelInvite,
  useDeclineInvite,
  useInvite,
  useMyInvites,
  useSchoolInvites,
} from './use-settings-extras';

type InviteRole = 'admin' | 'teacher' | 'student';

/** Invite people by email; they accept in Settings after signing in with that address. */
export function SchoolInvites({ schoolId, actor }: { schoolId: string; actor: Role }) {
  const invites = useSchoolInvites(schoolId);
  const invite = useInvite(schoolId);
  const cancel = useCancelInvite(schoolId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InviteRole>('teacher');
  const roles: InviteRole[] =
    actor === 'owner' ? ['teacher', 'student', 'admin'] : ['teacher', 'student'];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail('') });
  };

  return (
    <Card title={t('settings.invites')}>
      <p className="text-kiwi-muted text-sm">{t('settings.invitesHint')}</p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label={t('settings.inviteEmail')}
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              invite.reset();
            }}
          />
        </div>
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium">{t('settings.inviteRole')}</span>
          <select
            className={`${SELECT} h-11`}
            value={role}
            onChange={(e) => setRole(e.target.value as InviteRole)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {t(`role.${r}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={invite.isPending || !email.trim()}>
          {t('settings.sendInvite')}
        </Button>
      </form>
      {invite.data && (
        <p role="status" className="text-kiwi-muted text-sm">
          {t(invite.data.emailed ? 'settings.invited' : 'settings.invitedNoEmail')}
        </p>
      )}
      {(invite.error || cancel.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(invite.error ?? cancel.error)}
        </p>
      )}
      {invite.error && <UpgradeLink error={invite.error} />}
      {(invites.data?.invites.length ?? 0) > 0 && (
        <ul className="grid divide-y divide-kiwi-border text-sm">
          {invites.data?.invites.map((i) => (
            <li key={i.email} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="min-w-0 flex-1 break-all">{i.email}</span>
              <span className="text-kiwi-muted text-xs">{t(`role.${i.role}`)}</span>
              <QuietButton disabled={cancel.isPending} onClick={() => cancel.mutate(i.email)}>
                {t('settings.cancelInvite')}
              </QuietButton>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Invitations waiting for the signed-in person, shown at the top of My schools. */
export function MyInvites() {
  const invites = useMyInvites();
  const accept = useAcceptInvite();
  const decline = useDeclineInvite();
  const list = invites.data?.invites ?? [];
  if (list.length === 0) return null;
  const busy = accept.isPending || decline.isPending;
  return (
    <div className="grid gap-2 rounded-xl border border-brand-500/40 bg-brand-500/5 p-3">
      {list.map((i) => (
        <div key={i.schoolId} className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0 flex-1 text-sm">
            {t(i.invitedBy ? 'settings.inviteFrom' : 'settings.inviteTo', {
              school: i.schoolName,
              role: t(`role.${i.role}`),
              name: i.invitedBy ?? '',
            })}
          </span>
          <Button disabled={busy} onClick={() => accept.mutate(i.schoolId)}>
            {t('settings.accept')}
          </Button>
          <QuietButton disabled={busy} onClick={() => decline.mutate(i.schoolId)}>
            {t('settings.decline')}
          </QuietButton>
        </div>
      ))}
      {(accept.error || decline.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(accept.error ?? decline.error)}
        </p>
      )}
      {accept.error && <UpgradeLink error={accept.error} />}
    </div>
  );
}
