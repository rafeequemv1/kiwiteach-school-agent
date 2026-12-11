import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { SELECT } from '../question-bank/chapter-picker';
import { usePath } from '../shell/route';
import { TESTS_PATH } from './paths';
import { TestCreator } from './test-creator';
import { TestList } from './test-list';
import { TestPaper } from './test-paper';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);

/**
 * Class Tests: /app/paper-tests lists a school's tests,
 * /app/paper-tests/<school>/new builds one, /app/paper-tests/<school>/<test> shows it.
 */
export function ClassTests({ me }: { me: Me }) {
  const schools = me.schools.filter((s) => STAFF.has(s.role));
  const [path, navigate] = usePath();
  const [listSchool, setListSchool] = useState(schools[0]?.id ?? null);
  const [schoolSeg, testSeg] = path.slice(TESTS_PATH.length).split('/').filter(Boolean);
  const school = schools.find((s) => s.id === schoolSeg);

  if (schools.length === 0 || !listSchool) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-3 p-4 sm:p-6">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.paperTests')}</h1>
        <p className="text-kiwi-muted text-sm">{t('tests.noSchool')}</p>
      </div>
    );
  }
  if (school && testSeg === 'new') {
    return (
      <TestCreator
        schoolId={school.id}
        onDone={(id) => navigate(`${TESTS_PATH}/${school.id}/${id}`)}
      />
    );
  }
  if (school && testSeg) {
    return (
      <TestPaper
        key={testSeg}
        schoolId={school.id}
        testId={testSeg}
        onBack={() => navigate(TESTS_PATH)}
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
      <TestList
        key={listSchool}
        schoolId={listSchool}
        onOpen={(id) => navigate(`${TESTS_PATH}/${listSchool}/${id}`)}
        onNew={() => navigate(`${TESTS_PATH}/${listSchool}/new`)}
      />
    </div>
  );
}
