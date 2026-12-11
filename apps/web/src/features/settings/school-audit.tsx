import { useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from './box';
import { useAuditLog } from './use-settings-extras';

const KNOWN = new Set([
  'school.create',
  'school.rename',
  'school.branding',
  'school.paper_settings',
  'school.logo',
  'school.logo_remove',
  'school.staff_code',
  'school.staff_code_off',
  'member.role',
  'member.remove',
  'member.leave',
  'member.suspend',
  'member.restore',
  'member.invite',
  'member.invite_cancel',
  'member.invite_accept',
  'member.join_staff',
  'platform.ai_budget',
  'platform.grants',
]);

const when = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Who changed what in the school, newest first. Opens on demand. */
export function SchoolAudit({ schoolId }: { schoolId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card title={t('settings.audit')}>
      {open ? (
        <AuditList schoolId={schoolId} />
      ) : (
        <QuietButton
          className="justify-self-start border border-kiwi-border"
          onClick={() => setOpen(true)}
        >
          {t('settings.showAudit')}
        </QuietButton>
      )}
    </Card>
  );
}

function AuditList({ schoolId }: { schoolId: string }) {
  const log = useAuditLog(schoolId);
  const entries = log.data?.pages.flatMap((p) => p.entries) ?? [];
  if (log.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (log.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(log.error)}
      </p>
    );
  }
  return (
    <>
      <ol className="grid divide-y divide-kiwi-border text-sm">
        {entries.map((e) => {
          const action = KNOWN.has(e.action) ? t(`audit.${e.action}` as MessageKey) : e.action;
          const who =
            e.actorName ??
            t(e.action.startsWith('platform.') ? 'audit.kiwiteach' : 'audit.someone');
          return (
            <li key={e.id} className="flex flex-wrap gap-x-3 gap-y-0.5 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{who}</span> · {action}
              </span>
              <time className="text-kiwi-muted text-xs tabular-nums">{when(e.createdAt)}</time>
            </li>
          );
        })}
      </ol>
      {log.hasNextPage && (
        <QuietButton
          className="justify-self-start"
          disabled={log.isFetchingNextPage}
          onClick={() => log.fetchNextPage()}
        >
          {t('settings.more')}
        </QuietButton>
      )}
    </>
  );
}
