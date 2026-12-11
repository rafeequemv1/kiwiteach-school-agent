import type { ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { usePath } from '../shell/route';
import { classReportPath, REPORTS_PATH, segments } from '../students/paths';
import { staffSchools } from '../students/school-picker';
import { useClasses } from '../students/use-students';
import { ClassReport } from './class-report';
import { ReportsDashboard } from './dashboard';
import { StudentReport } from './student-report';

type Me = ResponseOf<typeof routes.me>;

/**
 * Reports: /app/reports is the old dashboard (campus comparison and merit
 * list), /app/reports/<school> the same filtered to one school,
 * /app/reports/<school>/<class> a class's online test results, and
 * /app/reports/<school>/students/<student> one student's.
 */
export function Reports({ me }: { me: Me }) {
  const schools = staffSchools(me);
  const [path] = usePath();
  const [schoolSeg, second, third] = segments(path, REPORTS_PATH);
  const school = schools.find((s) => s.id === schoolSeg);

  if (school && second === 'students' && third) {
    return <StudentReport key={third} schoolId={school.id} studentId={third} />;
  }
  if (school && second) {
    return <ClassReports key={school.id} schools={schools} schoolId={school.id} classId={second} />;
  }
  return <ReportsDashboard schools={schools} initialSchool={school?.id ?? 'all'} />;
}

function ClassReports({
  schools,
  schoolId,
  classId,
}: {
  schools: { id: string; name: string }[];
  schoolId: string;
  classId: string;
}) {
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
  if (!list.some((c) => c.id === classId)) {
    return <ReportsDashboard schools={schools} initialSchool={schoolId} />;
  }
  return (
    <ClassReport
      key={classId}
      schoolId={schoolId}
      classes={list}
      classId={classId}
      onClass={(id) => navigate(classReportPath(schoolId, id))}
    />
  );
}
