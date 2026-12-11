import type { RosterStudent } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { usePath } from '../shell/route';
import { ConfirmButton } from './confirm-button';
import { studentReportPath } from './paths';

const TH = 'px-4 py-3';
const TD = 'px-4 py-2';
const ACTION = 'px-2 py-1 text-xs';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

/** A round initials badge in place of the old generated avatar image. */
function Avatar({ name, size }: { name: string; size: 'sm' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-kiwi-border bg-kiwi-surface-muted font-semibold text-kiwi-muted ${size === 'lg' ? 'mb-3 size-12 text-sm' : 'size-7 text-[10px]'}`}
    >
      {initials(name)}
    </span>
  );
}

function Account({ joined }: { joined: boolean }) {
  return joined ? (
    <span className="rounded-full bg-brand-500/15 px-2 py-0.5 font-medium text-[11px] text-brand-700 dark:text-brand-500">
      {t('students.joined')}
    </span>
  ) : (
    <span className="text-[11px] text-kiwi-muted">{t('students.notJoined')}</span>
  );
}

interface ViewProps {
  schoolId: string;
  schoolName: string;
  students: RosterStudent[];
  classNames: Map<string, string>;
}

/** The old "Details" list: name with avatar, class, campus, then the new roll/email/account data. */
export function RosterTable({
  schoolId,
  schoolName,
  students,
  classNames,
  removing,
  onEdit,
  onRemove,
}: ViewProps & {
  removing: boolean;
  onEdit: (student: RosterStudent) => void;
  onRemove: (studentId: string) => void;
}) {
  const [, navigate] = usePath();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-left text-xs">
        <thead className="border-kiwi-border border-b bg-kiwi-surface-muted font-medium text-[11px] text-kiwi-muted">
          <tr>
            <th className={TH}>{t('ws.students.col.name')}</th>
            <th className={TH}>{t('students.col.roll')}</th>
            <th className={TH}>{t('students.col.class')}</th>
            <th className={TH}>{t('ws.students.campus')}</th>
            <th className={TH}>{t('students.col.email')}</th>
            <th className={TH}>{t('students.col.account')}</th>
            <th className={`${TH} text-right`}>
              <span className="sr-only">{t('students.edit')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-kiwi-border">
          {students.map((s) => (
            <tr key={s.id} className="align-middle hover:bg-kiwi-hover">
              <td className={TD}>
                <div className="flex items-center gap-2.5">
                  <Avatar name={s.name} size="sm" />
                  <span className="font-medium text-kiwi-text">{s.name}</span>
                </div>
              </td>
              <td className={`${TD} text-kiwi-muted tabular-nums`}>{s.rollNumber ?? '—'}</td>
              <td className={`${TD} font-medium text-kiwi-text-2`}>
                {(s.classId && classNames.get(s.classId)) ?? '—'}
              </td>
              <td className={`${TD} text-kiwi-muted`}>{schoolName}</td>
              <td className={`${TD} max-w-56 truncate text-kiwi-muted`}>{s.email ?? ''}</td>
              <td className={TD}>
                <Account joined={s.joined} />
              </td>
              <td className={`${TD} whitespace-nowrap text-right`}>
                <QuietButton
                  className={ACTION}
                  onClick={() => navigate(studentReportPath(schoolId, s.id))}
                >
                  {t('students.report')}
                </QuietButton>
                <QuietButton className={ACTION} onClick={() => onEdit(s)}>
                  {t('students.edit')}
                </QuietButton>
                <ConfirmButton
                  danger
                  question={t('students.removeConfirm', { name: s.name })}
                  disabled={removing}
                  onConfirm={() => onRemove(s.id)}
                >
                  {t('students.remove')}
                </ConfirmButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The old grid of student cards; a card opens the student's report. */
export function RosterGrid({ schoolId, schoolName, students, classNames }: ViewProps) {
  const [, navigate] = usePath();
  return (
    <ul className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {students.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            onClick={() => navigate(studentReportPath(schoolId, s.id))}
            className="flex w-full flex-col items-center rounded-md border border-kiwi-border bg-kiwi-surface p-4 shadow-sm transition-all hover:border-kiwi-border-strong"
          >
            <Avatar name={s.name} size="lg" />
            <span className="w-full truncate text-center font-medium text-kiwi-text text-xs leading-tight">
              {s.name}
            </span>
            <span className="mb-2 font-medium text-[9px] text-kiwi-muted tracking-wider">
              {(s.classId && classNames.get(s.classId)) ?? t('students.noClass')}
            </span>
            <span className="max-w-full truncate whitespace-nowrap rounded-full border border-kiwi-border bg-kiwi-surface-muted px-2 py-0.5 text-[8px] text-kiwi-text-2">
              {schoolName}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
