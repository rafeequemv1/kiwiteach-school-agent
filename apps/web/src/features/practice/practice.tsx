import { ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { useMe } from '../auth/use-me';
import { MOCK_PATH } from '../mock-tests/use-mock-tests';
import { usePath } from '../shell/route';
import { SchoolPicker } from '../students/school-picker';
import { PracticeBuilder } from './practice-builder';
import { PracticeHistory } from './practice-history';
import { PracticeRun } from './practice-run';
import { PRACTICE_PATH, practicePath } from './use-practice';

/**
 * Practice by chapter, as the old student mock-test dashboard offered: pick
 * chapters from the banks your school may use and get a set at once.
 * /app/mock-tests/practice[/<school>[/<set>]].
 */
export function Practice() {
  const me = useMe();
  const [path, navigate] = usePath();
  const [schoolSeg, practiceId] = path.slice(PRACTICE_PATH.length).split('/').filter(Boolean);
  if (me.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  const schools = me.data?.schools ?? [];
  const school = schools.find((s) => s.id === schoolSeg) ?? schools[0];
  const back = (to: string, label: string) => (
    <QuietButton
      onClick={() => navigate(to)}
      className="inline-flex items-center gap-1 justify-self-start"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {label}
    </QuietButton>
  );

  if (school && practiceId) {
    return (
      <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
        {back(`${PRACTICE_PATH}/${school.id}`, t('practice.back'))}
        <PracticeRun key={practiceId} schoolId={school.id} practiceId={practiceId} />
      </div>
    );
  }
  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 sm:p-6">
      {back(MOCK_PATH, t('mock.back'))}
      <div className="grid gap-1">
        <h1 className="font-semibold text-xl tracking-tight">{t('practice.title')}</h1>
        <p className="text-kiwi-muted text-sm">{t('practice.intro')}</p>
      </div>
      {!school ? (
        <p className="rounded-2xl border border-kiwi-border border-dashed p-6 text-sm">
          {t('practice.noSchool')}
        </p>
      ) : (
        <>
          <div className="-mx-4">
            <SchoolPicker
              schools={schools}
              value={school.id}
              onChange={(id) => navigate(`${PRACTICE_PATH}/${id}`)}
            />
          </div>
          <PracticeBuilder
            key={school.id}
            schoolId={school.id}
            onStarted={(id) => navigate(practicePath(school.id, id))}
          />
          <PracticeHistory
            schoolId={school.id}
            onOpen={(id) => navigate(practicePath(school.id, id))}
          />
        </>
      )}
    </div>
  );
}
