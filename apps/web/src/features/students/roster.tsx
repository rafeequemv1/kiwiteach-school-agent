import type { RosterStudent, SchoolClass } from '@kiwiteach/shared';
import { FileUp, SearchX, UserPlus, Users } from 'lucide-react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../workspace';
import { failureText } from '../review/errors';
import type { View } from './header-actions';
import { RosterGrid, RosterTable } from './roster-views';
import { useDeleteStudent, useRoster } from './use-students';

/** The STUDENTS panel: list or grid of the roster, with the old empty and no-match states. */
export function Roster({
  schoolId,
  schoolName,
  classes,
  classId,
  q,
  view,
  onAdd,
  onImport,
  onEdit,
  onClearFilters,
}: {
  schoolId: string;
  schoolName: string;
  classes: SchoolClass[];
  classId: string | null;
  q: string;
  view: View;
  onAdd: () => void;
  onImport: () => void;
  onEdit: (student: RosterStudent) => void;
  onClearFilters: () => void;
}) {
  const roster = useRoster(schoolId, classId, q);
  const remove = useDeleteStudent(schoolId);
  const classNames = new Map(classes.map((c) => [c.id, c.name]));
  const students = roster.data?.students ?? [];

  return (
    <div className="grid min-w-0 gap-0">
      <Panel title={t('ws.students.panel')}>
        {remove.error && (
          <p
            role="alert"
            className="border-kiwi-border border-b px-4 py-2 text-kiwi-danger text-sm"
          >
            {failureText(remove.error)}
          </p>
        )}
        {roster.isPending ? (
          <div className="py-16 text-center text-kiwi-muted text-sm">
            {t('ws.students.loading')}
          </div>
        ) : roster.isError ? (
          <div className="grid justify-items-center gap-3 py-16 text-center text-kiwi-muted text-sm">
            {t('students.loadFailed')}
            <Button onClick={() => roster.refetch()}>{t('common.retry')}</Button>
          </div>
        ) : students.length === 0 && !q ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-center text-kiwi-muted">
            <Users aria-hidden="true" className="size-12 opacity-40" />
            <div>
              <p className="font-medium text-kiwi-text-2 text-sm">{t('ws.students.emptyTitle')}</p>
              <p className="mt-1 text-kiwi-muted text-xs">{t('ws.students.emptyBody')}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={onAdd} className={DARK_BUTTON}>
                <UserPlus aria-hidden="true" className="size-3.5" />
                {t('students.add')}
              </button>
              <button type="button" onClick={onImport} className={LIGHT_BUTTON}>
                <FileUp aria-hidden="true" className="size-3.5" />
                {t('ws.students.importCsv')}
              </button>
            </div>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-center text-kiwi-muted">
            <SearchX aria-hidden="true" className="size-12 opacity-40" />
            <p className="font-medium text-sm">{t('ws.students.noMatch')}</p>
            <button
              type="button"
              onClick={onClearFilters}
              className="font-medium text-kiwi-text-2 text-xs underline hover:text-kiwi-text"
            >
              {t('ws.students.clearFilters')}
            </button>
          </div>
        ) : view === 'grid' ? (
          <RosterGrid
            schoolId={schoolId}
            schoolName={schoolName}
            students={students}
            classNames={classNames}
          />
        ) : (
          <RosterTable
            schoolId={schoolId}
            schoolName={schoolName}
            students={students}
            classNames={classNames}
            removing={remove.isPending}
            onEdit={onEdit}
            onRemove={(id) => remove.mutate(id)}
          />
        )}
      </Panel>
      {students.length > 0 && (
        <footer className="flex items-center justify-between gap-3 border-kiwi-border border-t bg-kiwi-surface-muted px-4 py-3">
          <p className="font-medium text-[11px] text-kiwi-muted">
            {t('ws.students.showing', { count: students.length })}
          </p>
          {roster.data?.truncated && (
            <p className="text-[11px] text-kiwi-muted">{t('students.truncated')}</p>
          )}
        </footer>
      )}
    </div>
  );
}
