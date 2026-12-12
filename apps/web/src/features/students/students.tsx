import type { ResponseOf, RosterStudent, routes } from '@kiwiteach/shared';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { PAGE, PageHeader, Panel } from '../../workspace';
import { usePath } from '../shell/route';
import { Syllabus } from '../syllabus/syllabus';
import { ClassHeader } from './class-header';
import { Filters } from './filters';
import { HeaderActions, type View } from './header-actions';
import { ImportStudents } from './import-students';
import { Modal } from './modal';
import { STUDENTS_PATH, segments } from './paths';
import { Roster } from './roster';
import { staffSchools } from './school-picker';
import { StudentForm } from './student-form';
import { useClasses } from './use-students';

type Me = ResponseOf<typeof routes.me>;
type Dialog = { kind: 'add' } | { kind: 'import' } | { kind: 'edit'; student: RosterStudent };

/** Students: /app/students/<school>/<class> filters the directory to a class; no class shows everyone. */
export function Students({ me }: { me: Me }) {
  const schools = staffSchools(me, 'students.manage');
  const [path, navigate] = usePath();
  const [schoolSeg, classSeg] = segments(path, STUDENTS_PATH);
  const school = schools.find((s) => s.id === schoolSeg) ?? schools[0];

  if (!school) {
    return (
      <div className={PAGE}>
        <PageHeader title={t('ws.students.title')} subtitle={t('ws.students.subtitle')} />
        <div className="p-4">
          <Panel title={t('ws.students.panel')}>
            <p className="px-4 py-16 text-center text-kiwi-muted text-sm">
              {t('students.noSchool')}
            </p>
          </Panel>
        </div>
      </div>
    );
  }
  // /app/students/<school>/syllabus: chapters and topics left out of question selection.
  if (classSeg === 'syllabus') {
    return (
      <Syllabus schoolId={school.id} onBack={() => navigate(`${STUDENTS_PATH}/${school.id}`)} />
    );
  }
  return (
    <SchoolStudents
      key={school.id}
      schools={schools}
      schoolId={school.id}
      classId={classSeg ?? null}
      onSchool={(id) => navigate(`${STUDENTS_PATH}/${id}`)}
      onClass={(id) => navigate(`${STUDENTS_PATH}/${school.id}${id ? `/${id}` : ''}`)}
      onSyllabus={() => navigate(`${STUDENTS_PATH}/${school.id}/syllabus`)}
    />
  );
}

function SchoolStudents({
  schools,
  schoolId,
  classId,
  onSchool,
  onClass,
  onSyllabus,
}: {
  schools: { id: string; name: string }[];
  schoolId: string;
  classId: string | null;
  onSchool: (schoolId: string) => void;
  onClass: (classId: string | null) => void;
  onSyllabus: () => void;
}) {
  const classes = useClasses(schoolId);
  const [view, setView] = useState<View>('list');
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const list = classes.data?.classes ?? [];
  const current = list.find((c) => c.id === classId) ?? null;
  const close = () => setDialog(null);
  const schoolName = schools.find((s) => s.id === schoolId)?.name ?? '';

  return (
    <div className={PAGE}>
      <PageHeader
        title={t('ws.students.title')}
        subtitle={t('ws.students.subtitle')}
        actions={
          <HeaderActions
            view={view}
            onView={setView}
            disabled={!classes.data}
            onImport={() => setDialog({ kind: 'import' })}
            onAdd={() => setDialog({ kind: 'add' })}
            onSyllabus={onSyllabus}
          />
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <Filters
          schools={schools}
          schoolId={schoolId}
          onSchool={onSchool}
          classes={list}
          classId={current?.id ?? null}
          onClass={onClass}
          search={search}
          onSearch={setSearch}
        />
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto px-4 pb-4">
          {classes.isPending ? (
            <Panel title={t('ws.students.panel')}>
              <p className="py-16 text-center text-kiwi-muted text-sm">
                {t('ws.students.loading')}
              </p>
            </Panel>
          ) : classes.isError ? (
            <Panel title={t('ws.students.panel')}>
              <div className="grid justify-items-center gap-3 py-16 text-center text-kiwi-muted text-sm">
                {t('students.loadFailed')}
                <Button onClick={() => classes.refetch()}>{t('common.retry')}</Button>
              </div>
            </Panel>
          ) : (
            <>
              {current && (
                <ClassHeader
                  key={current.id}
                  schoolId={schoolId}
                  schoolClass={current}
                  onDeleted={() => onClass(null)}
                />
              )}
              <Roster
                schoolId={schoolId}
                schoolName={schoolName}
                classes={list}
                classId={current?.id ?? null}
                q={q}
                view={view}
                onAdd={() => setDialog({ kind: 'add' })}
                onImport={() => setDialog({ kind: 'import' })}
                onEdit={(student) => setDialog({ kind: 'edit', student })}
                onClearFilters={() => {
                  setSearch('');
                  onClass(null);
                }}
              />
            </>
          )}
        </div>
      </div>
      {dialog && (
        <Modal
          label={
            dialog.kind === 'import'
              ? t('ws.students.importTitle')
              : dialog.kind === 'edit'
                ? t('students.edit')
                : t('students.add')
          }
          wide={dialog.kind === 'import'}
          onClose={close}
        >
          {dialog.kind === 'import' ? (
            <ImportStudents
              schoolId={schoolId}
              classes={list}
              classId={current?.id ?? null}
              onClose={close}
            />
          ) : (
            <StudentForm
              key={dialog.kind === 'edit' ? dialog.student.id : 'new'}
              schoolId={schoolId}
              classes={list}
              classId={current?.id ?? null}
              student={dialog.kind === 'edit' ? dialog.student : undefined}
              onClose={close}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
