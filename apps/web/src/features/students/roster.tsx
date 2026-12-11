import type { RosterStudent, SchoolClass } from '@kiwiteach/shared';
import { Search, UserPlus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ConfirmButton } from './confirm-button';
import { ImportStudents } from './import-students';
import { studentReportPath } from './paths';
import { StudentForm } from './student-form';
import { useDeleteStudent, useRoster } from './use-students';

type Panel = { kind: 'add' } | { kind: 'import' } | { kind: 'edit'; student: RosterStudent };

const TH = 'px-3 py-2 font-medium';
const TD = 'px-3 py-2';

/** The roster, all or one class: search, add, paste a list, edit, remove. */
export function Roster({
  schoolId,
  classes,
  classId,
}: {
  schoolId: string;
  classes: SchoolClass[];
  classId: string | null;
}) {
  const [, navigate] = usePath();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const roster = useRoster(schoolId, classId, q);
  const remove = useDeleteStudent(schoolId);
  const [panel, setPanel] = useState<Panel | null>(null);
  const className = new Map(classes.map((c) => [c.id, c.name]));
  const close = () => setPanel(null);

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-56">
          <span className="sr-only">{t('students.search')}</span>
          <Search
            aria-hidden="true"
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-kiwi-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('students.search')}
            maxLength={100}
            className="h-10 w-full rounded-lg border border-kiwi-border-strong bg-kiwi-surface pr-3 pl-9 text-sm"
          />
        </label>
        <QuietButton onClick={() => setPanel({ kind: 'import' })}>
          {t('students.import')}
        </QuietButton>
        <Button
          className="inline-flex items-center gap-1.5 py-2"
          onClick={() => setPanel({ kind: 'add' })}
        >
          <UserPlus aria-hidden="true" className="size-4" />
          {t('students.add')}
        </Button>
      </div>

      {panel?.kind === 'import' && (
        <ImportStudents schoolId={schoolId} classes={classes} classId={classId} onClose={close} />
      )}
      {panel && panel.kind !== 'import' && (
        <StudentForm
          key={panel.kind === 'edit' ? panel.student.id : 'new'}
          schoolId={schoolId}
          classes={classes}
          classId={classId}
          student={panel.kind === 'edit' ? panel.student : undefined}
          onClose={close}
        />
      )}
      {remove.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(remove.error)}
        </p>
      )}

      {roster.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : roster.isError ? (
        <CenteredMessage>
          <span className="grid justify-items-center gap-3">
            {t('students.loadFailed')}
            <Button onClick={() => roster.refetch()}>{t('common.retry')}</Button>
          </span>
        </CenteredMessage>
      ) : roster.data.students.length === 0 ? (
        <p className="rounded-2xl border border-kiwi-border border-dashed p-8 text-center text-kiwi-muted text-sm">
          {q ? t('students.noMatch') : t('students.empty')}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="bg-kiwi-hover text-kiwi-muted text-xs">
                <tr>
                  <th className={TH}>{t('students.col.roll')}</th>
                  <th className={TH}>{t('students.col.name')}</th>
                  {classId === null && <th className={TH}>{t('students.col.class')}</th>}
                  <th className={TH}>{t('students.col.email')}</th>
                  <th className={TH}>{t('students.col.account')}</th>
                  <th className={TH}>
                    <span className="sr-only">{t('students.edit')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {roster.data.students.map((s) => (
                  <tr key={s.id} className="border-kiwi-border border-t align-middle">
                    <td className={`${TD} tabular-nums`}>{s.rollNumber ?? '—'}</td>
                    <td className={`${TD} font-medium`}>{s.name}</td>
                    {classId === null && (
                      <td className={`${TD} text-kiwi-muted`}>
                        {(s.classId && className.get(s.classId)) ?? t('students.noClass')}
                      </td>
                    )}
                    <td className={`${TD} max-w-56 truncate text-kiwi-muted`}>{s.email ?? ''}</td>
                    <td className={TD}>
                      {s.joined ? (
                        <span className="rounded-full bg-brand-500/15 px-2 py-0.5 font-medium text-brand-700 text-xs dark:text-brand-500">
                          {t('students.joined')}
                        </span>
                      ) : (
                        <span className="text-kiwi-muted text-xs">{t('students.notJoined')}</span>
                      )}
                    </td>
                    <td className={`${TD} whitespace-nowrap text-right`}>
                      <QuietButton onClick={() => navigate(studentReportPath(schoolId, s.id))}>
                        {t('students.report')}
                      </QuietButton>
                      <QuietButton onClick={() => setPanel({ kind: 'edit', student: s })}>
                        {t('students.edit')}
                      </QuietButton>
                      <ConfirmButton
                        danger
                        question={t('students.removeConfirm', { name: s.name })}
                        disabled={remove.isPending}
                        onConfirm={() => remove.mutate(s.id)}
                      >
                        {t('students.remove')}
                      </ConfirmButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {roster.data.truncated && (
            <p className="text-kiwi-muted text-sm">{t('students.truncated')}</p>
          )}
        </>
      )}
    </div>
  );
}
