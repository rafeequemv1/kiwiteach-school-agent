import type { StudyExam } from '@kiwiteach/shared';
import { History, Sparkles } from 'lucide-react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { useMe } from '../auth/use-me';
import { Practice } from '../practice/practice';
import { PRACTICE_PATH } from '../practice/use-practice';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { MockSeries, SubjectTests } from '../study/mock-series';
import { SourceCredit } from '../study/source-credit';
import { CARD, StudyPage } from '../study/study-page';
import { MockResult } from './mock-result';
import { MOCK_PATH, mockTarget, useMockCatalog, useMockHistory } from './use-mock-tests';

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Mock tests: the exam's full mocks and subject tests, then the ones taken inside the app. */
export function MockTests() {
  const [path, navigate] = usePath();
  const target = mockTarget(path);
  if (target.view === 'practice') return <Practice />;
  if (target.view === 'result') {
    return (
      <MockResult
        key={target.attemptId}
        attemptId={target.attemptId}
        onBack={() => navigate(MOCK_PATH)}
      />
    );
  }
  return (
    <StudyPage title={t('section.mockTests')} intro={t('study.mocks.intro')}>
      {(data) => (
        <>
          <MockSeries data={data} />
          <SubjectTests data={data} />
          {/* NEET tests are made of past questions; the IAT ones are our own. */}
          {data.exam === 'neet' && <SourceCredit exam="neet" />}
          <MoreMocks exam={data.exam} onTake={(id) => navigate(`${MOCK_PATH}/${id}/take`)} />
        </>
      )}
    </StudyPage>
  );
}

/** The mock collection of each exam (b2c_mock_databases.slug). */
const COLLECTION: Record<StudyExam, string> = { neet: 'neet', 'iiser-iat': 'iiser' };

/** Tests taken inside the app (the b2c collections), practice from a school's bank, and past attempts. */
function MoreMocks({ exam, onTake }: { exam: StudyExam; onTake: (testId: string) => void }) {
  const [, navigate] = usePath();
  const me = useMe();
  const catalog = useMockCatalog();
  const history = useMockHistory();
  if (catalog.isPending) return null;
  if (catalog.isError) {
    return (
      <p role="alert" className="flex items-center gap-3 text-sm">
        {failureText(catalog.error)}
        <QuietButton onClick={() => catalog.refetch()}>{t('common.retry')}</QuietButton>
      </p>
    );
  }
  const attempts = history.data?.attempts ?? [];
  const groups = catalog.data.groups.filter(
    (g) => g.slug === COLLECTION[exam] && g.tests.length > 0,
  );
  return (
    <>
      {(me.data?.schools.length ?? 0) > 0 && (
        <section className={`${CARD} flex flex-wrap items-center gap-3 p-4`}>
          <Sparkles aria-hidden="true" className="size-6 text-brand-600" />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <h2 className="font-semibold">{t('practice.title')}</h2>
            <p className="text-kiwi-muted text-sm">{t('practice.card')}</p>
          </div>
          <Button onClick={() => navigate(PRACTICE_PATH)}>{t('practice.open')}</Button>
        </section>
      )}
      {groups.map((g) => (
        <section key={g.id} className="grid min-w-0 gap-3">
          <h2 className="font-semibold text-base">{t('study.more')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {g.tests.map((test) => (
              <li
                key={test.id}
                className="grid min-w-0 content-between gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4"
              >
                <div className="grid gap-1">
                  <h3 className="font-medium">{test.title}</h3>
                  <p className="text-kiwi-muted text-xs">
                    {t('mock.meta', {
                      questions: test.questionCount,
                      minutes: test.durationMinutes,
                      right: test.marksCorrect,
                      wrong: test.marksWrong,
                    })}
                  </p>
                  {test.lastAttempt && (
                    <button
                      type="button"
                      onClick={() => navigate(`${MOCK_PATH}/results/${test.lastAttempt?.id}`)}
                      className="justify-self-start text-brand-700 text-sm underline-offset-2 hover:underline dark:text-brand-500"
                    >
                      {t('mock.last', {
                        score: test.lastAttempt.score,
                        max: test.lastAttempt.maxScore,
                      })}
                    </button>
                  )}
                </div>
                <Button className="justify-self-start" onClick={() => onTake(test.id)}>
                  {test.attempts > 0 ? t('mock.again') : t('mock.start')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {attempts.length > 0 && (
        <section className="grid min-w-0 gap-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <History aria-hidden="true" className="size-4" />
            {t('mock.history')}
          </h2>
          <ul className="grid divide-y divide-kiwi-border rounded-2xl border border-kiwi-border bg-kiwi-surface">
            {attempts.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => navigate(`${MOCK_PATH}/results/${a.id}`)}
                  className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-kiwi-hover"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{a.title}</span>
                  <span className="text-kiwi-muted text-sm tabular-nums">
                    {t('mock.historyRow', {
                      score: a.score,
                      max: a.maxScore,
                      date: when(a.submittedAt),
                    })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
