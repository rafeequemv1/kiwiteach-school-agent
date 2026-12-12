import type { ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { AiUsage } from './ai-usage';
import { SeatWarning } from './billing-tab';
import { Card, SectionHead } from './box';
import { PaperBrandingCard } from './paper-branding';
import { RenameSchool, StaffCode } from './school-admin';
import { SchoolAudit } from './school-audit';
import { DeleteSchool, SchoolBranding } from './school-branding';
import { MyInvites, SchoolInvites } from './school-invites';
import { SchoolMembers } from './school-members';
import { StaffJoin } from './staff-join';
import { useLeaveSchool } from './use-settings';

type Me = ResponseOf<typeof routes.me>;
type School = Me['schools'][number];

function Note({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-3 text-[12px] text-kiwi-muted">
      {text}
    </p>
  );
}

/** Institutes: every school you are in, invitations to more, and joining with a staff code. */
export function InstitutesTab({ me, school }: { me: Me; school: School | null }) {
  const leave = useLeaveSchool();
  return (
    <div className="grid gap-4">
      <SectionHead
        title={t('wsSettings.nav.institutes')}
        subtitle={t('wsSettings.institutesSub')}
      />
      <Card title={t('settings.mySchools')}>
        <MyInvites />
        {me.schools.length === 0 ? (
          <p className="text-[12px] text-kiwi-muted">{t('settings.noSchools')}</p>
        ) : (
          <ul className="divide-y divide-kiwi-border rounded-lg border border-kiwi-border">
            {me.schools.map((s) => (
              <li
                key={s.id}
                className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
              >
                <span className="min-w-0 flex-1 truncate font-medium text-kiwi-text text-sm">
                  {s.name}
                </span>
                <span className="rounded bg-kiwi-hover px-1.5 py-0.5 font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
                  {t(`role.${s.role}`)}
                </span>
                {s.role !== 'owner' && (
                  <ConfirmButton
                    danger
                    question={t('settings.leaveConfirm', { school: s.name })}
                    disabled={leave.isPending}
                    onConfirm={() => leave.mutate(s.id)}
                  >
                    {t('settings.leave')}
                  </ConfirmButton>
                )}
              </li>
            ))}
          </ul>
        )}
        {leave.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(leave.error)}
          </p>
        )}
        {me.user.accountType !== 'student' && <StaffJoin />}
      </Card>
      {school?.role === 'owner' && (
        <>
          <RenameSchool key={`n${school.id}`} school={school} />
          <DeleteSchool key={`d${school.id}`} school={school} />
        </>
      )}
    </div>
  );
}

/** Team: invitations by email, the staff code, members and the school's change log. */
export function TeamTab({ me, school }: { me: Me; school: School | null }) {
  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.team')} subtitle={t('wsSettings.teamSub')} />
      {school ? (
        <>
          <SeatWarning key={`w${school.id}`} schoolId={school.id} />
          <SchoolInvites key={`i${school.id}`} schoolId={school.id} actor={school.role} />
          <StaffCode key={`c${school.id}`} schoolId={school.id} />
          <SchoolMembers key={`m${school.id}`} me={me} school={school} />
          <SchoolAudit key={`l${school.id}`} schoolId={school.id} />
        </>
      ) : (
        <Note text={t('wsSettings.notManager')} />
      )}
    </div>
  );
}

/** Branding: the school's logo and colour, for its owner. */
export function BrandingTab({ school }: { school: School | null }) {
  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.branding')} subtitle={t('wsSettings.brandingSub')} />
      {school?.role === 'owner' ? (
        <>
          <SchoolBranding key={`b${school.id}`} school={school} />
          <PaperBrandingCard key={`p${school.id}`} schoolId={school.id} />
        </>
      ) : (
        <Note text={t(school ? 'wsSettings.notOwner' : 'wsSettings.notManager')} />
      )}
    </div>
  );
}

/** AI allowance: the school's AI spend this month. */
export function AllowanceTab({ school }: { school: School | null }) {
  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.allowance')} subtitle={t('wsSettings.allowanceSub')} />
      {school ? (
        <AiUsage key={`a${school.id}`} schoolId={school.id} />
      ) : (
        <Note text={t('wsSettings.notManager')} />
      )}
    </div>
  );
}
