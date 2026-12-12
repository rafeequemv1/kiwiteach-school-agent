import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { TESTS_PATH } from '../../class-tests/paths';
import { useClassTest } from '../../class-tests/use-class-tests';
import { QuestionCard } from '../../question-bank/question-card';
import { usePath } from '../../shell/route';

/** A test the assistant made, in the Paper pane: its questions, and a way to open it in full. */
export function PaneTest({
  schoolId,
  testId,
  onClose,
}: {
  schoolId: string;
  testId: string;
  onClose: () => void;
}) {
  const test = useClassTest(schoolId, testId);
  const [, navigate] = usePath();
  const paper = test.data?.test;
  return (
    <section className="mx-auto grid w-full max-w-xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid min-w-0 flex-1">
          <h2 className="truncate font-semibold text-[14px]">
            {paper?.name ?? t('common.loading')}
          </h2>
          {paper && (
            <p className="text-[11px] text-kiwi-muted">
              {t('agent.madeTest', { count: paper.questionCount })}
            </p>
          )}
        </div>
        <Button onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}`)}>
          {t('agent.openTest')}
        </Button>
      </div>
      {test.isError && <p className="text-kiwi-muted text-sm">{t('tests.notFound')}</p>}
      {paper && (
        <ol aria-label={t('agent.paperTest')} className="grid gap-2">
          {paper.questions.map((q, i) => (
            <li key={q.id}>
              <QuestionCard question={q} number={i + 1} answers={false} />
            </li>
          ))}
        </ol>
      )}
      <QuietButton className="justify-self-start" onClick={onClose}>
        {t('agent.closeTest')}
      </QuietButton>
    </section>
  );
}
