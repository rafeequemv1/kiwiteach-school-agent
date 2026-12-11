import type { ResponseOf, Role, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './card';
import { useMembers, useRemoveMember, useSetMemberRole } from './use-settings';
import { useSetMemberStatus } from './use-settings-extras';

type Me = ResponseOf<typeof routes.me>;
type School = Me['schools'][number];
type Member = ResponseOf<typeof routes.listMembers>['members'][number];

/** Nobody changes the owner, and only the owner changes admins (the API checks the same). */
function canChange(actor: Role, member: Member, me: string) {
  if (member.userId === me || member.role === 'owner') return false;
  return member.role !== 'admin' || actor === 'owner';
}

export function SchoolMembers({ me, school }: { me: Me; school: School }) {
  const members = useMembers(school.id);
  const setRole = useSetMemberRole(school.id);
  const remove = useRemoveMember(school.id);
  const setStatus = useSetMemberStatus(school.id);
  const list = members.data?.pages.flatMap((p) => p.members) ?? [];
  const roles: Role[] =
    school.role === 'owner' ? ['admin', 'teacher', 'student'] : ['teacher', 'student'];
  const failure = setRole.error ?? remove.error ?? setStatus.error;

  return (
    <Card title={t('settings.members')}>
      {members.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {members.isError && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {t('settings.membersFailed')}
          <Button onClick={() => members.refetch()}>{t('common.retry')}</Button>
        </div>
      )}
      {failure && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(failure)}
        </p>
      )}
      <ul className="grid divide-y divide-kiwi-border">
        {list.map((m) => {
          const name = m.displayName ?? t('settings.unnamed');
          const editable = canChange(school.role, m, me.user.id);
          return (
            <li
              key={m.userId}
              className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-2"
            >
              <span className="min-w-0 flex-1 truncate">
                {name}
                {m.userId === me.user.id && (
                  <span className="text-kiwi-muted text-sm"> · {t('settings.you')}</span>
                )}
                {m.status !== 'active' && (
                  <span className="text-kiwi-muted text-sm"> · {t(`status.${m.status}`)}</span>
                )}
              </span>
              {editable ? (
                <>
                  <select
                    className={SELECT}
                    aria-label={t('settings.roleFor', { name })}
                    value={m.role}
                    disabled={setRole.isPending}
                    onChange={(e) =>
                      setRole.mutate({
                        userId: m.userId,
                        role: e.target.value as 'admin' | 'teacher' | 'student',
                      })
                    }
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {t(`role.${r}`)}
                      </option>
                    ))}
                  </select>
                  <QuietButton
                    disabled={setStatus.isPending}
                    onClick={() =>
                      setStatus.mutate({
                        userId: m.userId,
                        status: m.status === 'suspended' ? 'active' : 'suspended',
                      })
                    }
                  >
                    {t(m.status === 'suspended' ? 'settings.restore' : 'settings.suspend')}
                  </QuietButton>
                  <ConfirmButton
                    danger
                    question={t('settings.removeConfirm', { name })}
                    disabled={remove.isPending}
                    onConfirm={() => remove.mutate(m.userId)}
                  >
                    {t('settings.remove')}
                  </ConfirmButton>
                </>
              ) : (
                <span className="rounded-full bg-kiwi-hover px-2 py-0.5 text-kiwi-muted text-xs">
                  {t(`role.${m.role}`)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {members.hasNextPage && (
        <QuietButton
          className="justify-self-start"
          disabled={members.isFetchingNextPage}
          onClick={() => members.fetchNextPage()}
        >
          {t('settings.more')}
        </QuietButton>
      )}
    </Card>
  );
}
