import type { ResponseOf, routes } from '@kiwiteach/shared';
import { BarChart3 } from 'lucide-react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { usePath } from '../shell/route';
import { classReportPath, REPORTS_PATH, STUDENTS_PATH, segments } from '../students/paths';
import { SchoolPicker, staffSchools } from '../students/school-picker';
import { useClasses } from '../students/use-students';
import { ClassReport } from './class-report';
import { StudentReport } from './student-report';

type Me = ResponseOf<typeof routes.me>;

/**
 * Reports: /app/reports/<school>/<class> is a class's online test results,
 * /app/reports/<school>/students/<student> one student's.
 */
export function Reports({ me }: { me: Me }) {
  const schools = staffSchools(me);
  const [path, navigate] = usePath();
  const [schoolSeg, second, third] = segments(path, REPORTS_PATH);
  const school = schools.find((s) => s.id === schoolSeg) ?? schools[0];

  if (!school) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-3 p-4 sm:p-6">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.reports')}</h1>
        <p className="text-kiwi-muted text-sm">{t('reports.noSchool')}</p>
      </div>
    );
  }
  if (second === 'students' && third) {
    return <StudentReport key={third} schoolId={school.id} studentId={third} />;
  }
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] content-start">
      <SchoolPicker
        schools={schools}
        value={school.id}
        onChange={(id) => navigate(`${REPORTS_PATH}/${id}`)}
      />
      <ClassReports key={school.id} schoolId={school.id} classId={second ?? null} />
    </div>
  );
}

function ClassReports({ schoolId, classId }: { schoolId: string; classId: string | null }) {
  const [, navigate] = usePath();
  const classes = useClasses(schoolId);
  if (classes.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (classes.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('students.loadFailed')}
          <Button onClick={() => classes.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const list = classes.data.classes;
  const current = list.find((c) => c.id === classId);
  if (current) {
    return (
      <ClassReport
        key={current.id}
        schoolId={schoolId}
        classes={list}
        classId={current.id}
        onClass={(id) => navigate(classReportPath(schoolId, id))}
      />
    );
  }
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <h1 className="font-semibold text-xl tracking-tight">{t('section.reports')}</h1>
      {list.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-kiwi-border border-dashed p-10 text-center">
          <BarChart3 aria-hidden="true" className="size-8 text-kiwi-muted" />
          <p className="text-sm">{t('reports.noClasses')}</p>
          <Button onClick={() => navigate(`${STUDENTS_PATH}/${schoolId}`)}>
            {t('reports.openStudents')}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-kiwi-muted text-sm">{t('reports.pickClass')}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => navigate(classReportPath(schoolId, c.id))}
                  className="grid w-full gap-0.5 rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 text-left hover:bg-kiwi-hover"
                >
                  <span className="font-medium">{c.name}</span>
                  <span className="text-kiwi-muted text-xs">
                    {t('students.count', { count: c.studentCount, joined: c.joinedCount })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
