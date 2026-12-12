import type { ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { PaperResults } from '../paper-results/paper-results';
import { usePath } from '../shell/route';
import { TESTS_PATH } from './paths';
import { TestCreator } from './test-creator';
import { TestList } from './test-list';
import { TestPaper } from './test-paper';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);

/**
 * Class Tests: /app/paper-tests lists a school's tests,
 * /app/paper-tests/<school>/new[/<folder>] builds one, /app/paper-tests/<school>/<test> shows it,
 * and /app/paper-tests/<school>/<test>/results grades its OMR sheets.
 */
export function ClassTests({ me }: { me: Me }) {
  const schools = me.schools.filter((s) => STAFF.has(s.role));
  const [path, navigate] = usePath();
  const [schoolSeg, testSeg, folderSeg] = path.slice(TESTS_PATH.length).split('/').filter(Boolean);
  const school = schools.find((s) => s.id === schoolSeg);

  if (schools.length === 0) {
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
        folderId={folderSeg ?? null}
        onDone={(id) => navigate(`${TESTS_PATH}/${school.id}/${id}`)}
      />
    );
  }
  if (school && testSeg && folderSeg === 'results') {
    return (
      <PaperResults
        key={testSeg}
        schoolId={school.id}
        testId={testSeg}
        onBack={() => navigate(`${TESTS_PATH}/${school.id}/${testSeg}`)}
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
    <TestList
      schools={schools}
      onOpen={(schoolId, testId) => navigate(`${TESTS_PATH}/${schoolId}/${testId}`)}
      onNew={(schoolId, folderId) =>
        navigate(`${TESTS_PATH}/${schoolId}/new${folderId ? `/${folderId}` : ''}`)
      }
    />
  );
}
