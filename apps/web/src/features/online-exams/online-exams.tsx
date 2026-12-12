import type { ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { TESTS_PATH } from '../class-tests/paths';
import { EXAMS_PATH } from '../online-tests/paths';
import { usePath } from '../shell/route';
import { staffSchools } from '../students/school-picker';
import { ExamCreator } from './exam-creator';
import { ExamList } from './exam-list';
import { ExamResults } from './exam-results';

type Me = ResponseOf<typeof routes.me>;

/**
 * Teachers' Online Tests: /app/online-exams lists a school's online tests,
 * /app/online-exams/<school>/new publishes one, /app/online-exams/<school>/<exam>
 * shares it and shows results as they come in.
 */
export function OnlineExams({ me }: { me: Me }) {
  const schools = staffSchools(me, 'tests.write');
  const [path, navigate] = usePath();
  const [schoolSeg, examSeg] = path.slice(EXAMS_PATH.length).split('/').filter(Boolean);
  const school = schools.find((s) => s.id === schoolSeg);

  if (schools.length === 0) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-3 p-4 sm:p-6">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.onlineExams')}</h1>
        <p className="text-kiwi-muted text-sm">{t('exams.noSchool')}</p>
      </div>
    );
  }
  if (school && examSeg === 'new') {
    return (
      <ExamCreator
        schoolId={school.id}
        onDone={(id) => navigate(`${EXAMS_PATH}/${school.id}/${id}`)}
        onCancel={() => navigate(EXAMS_PATH)}
        onMakeTest={() => navigate(`${TESTS_PATH}/${school.id}/new`)}
      />
    );
  }
  if (school && examSeg) {
    return (
      <ExamResults
        key={examSeg}
        schoolId={school.id}
        examId={examSeg}
        isAdmin={school.permissions.includes('members.manage')}
        onBack={() => navigate(EXAMS_PATH)}
        onOpen={(id) => navigate(`${EXAMS_PATH}/${school.id}/${id}`)}
      />
    );
  }
  return (
    <ExamList
      schools={schools}
      onOpen={(schoolId, examId) => navigate(`${EXAMS_PATH}/${schoolId}/${examId}`)}
      onNew={(schoolId) => navigate(`${EXAMS_PATH}/${schoolId}/new`)}
    />
  );
}
