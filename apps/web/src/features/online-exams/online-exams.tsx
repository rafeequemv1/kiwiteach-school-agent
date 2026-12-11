import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { TESTS_PATH } from '../class-tests/paths';
import { EXAMS_PATH } from '../online-tests/paths';
import { SELECT } from '../question-bank/chapter-picker';
import { usePath } from '../shell/route';
import { ExamCreator } from './exam-creator';
import { ExamList } from './exam-list';
import { ExamResults } from './exam-results';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);

/**
 * Teachers' Online Tests: /app/online-exams lists a school's online tests,
 * /app/online-exams/<school>/new publishes one, /app/online-exams/<school>/<exam>
 * shares it and shows results as they come in.
 */
export function OnlineExams({ me }: { me: Me }) {
  const schools = me.schools.filter((s) => STAFF.has(s.role));
  const [path, navigate] = usePath();
  const [listSchool, setListSchool] = useState(schools[0]?.id ?? null);
  const [schoolSeg, examSeg] = path.slice(EXAMS_PATH.length).split('/').filter(Boolean);
  const school = schools.find((s) => s.id === schoolSeg);

  if (schools.length === 0 || !listSchool) {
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
        onBack={() => navigate(EXAMS_PATH)}
      />
    );
  }
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] content-start">
      {schools.length > 1 && (
        <div className="border-kiwi-border border-b px-4 py-2">
          <label className="flex max-w-sm items-center gap-2 text-kiwi-muted text-xs">
            {t('bank.school')}
            <select
              className={`${SELECT} w-full`}
              value={listSchool}
              onChange={(e) => setListSchool(e.target.value)}
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <ExamList
        key={listSchool}
        schoolId={listSchool}
        onOpen={(id) => navigate(`${EXAMS_PATH}/${listSchool}/${id}`)}
        onNew={() => navigate(`${EXAMS_PATH}/${listSchool}/new`)}
      />
    </div>
  );
}
