import { ArrowLeft, Printer } from 'lucide-react';
import { useEffect } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { MathText } from '../question-bank/math';
import { QuestionCard } from '../question-bank/question-card';
import { useClassTest } from './use-class-tests';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** The paper as it prints: school and test name, the questions, then the answer key on its own page. */
export function PrintPaper({
  schoolId,
  schoolName,
  testId,
  onBack,
}: {
  schoolId: string;
  schoolName: string;
  testId: string;
  onBack: () => void;
}) {
  const test = useClassTest(schoolId, testId);
  useEffect(() => {
    if (test.data) document.title = test.data.test.name;
  }, [test.data]);

  if (test.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (test.isError) return <CenteredMessage>{t('tests.notFound')}</CenteredMessage>;
  const paper = test.data.test;

  return (
    <div className="min-h-dvh bg-white text-black">
      <div className="flex items-center gap-2 border-b px-4 py-2 print:hidden">
        <QuietButton className="inline-flex items-center gap-1" onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('tests.back')}
        </QuietButton>
        <span className="flex-1" />
        <Button className="inline-flex items-center gap-1.5" onClick={() => window.print()}>
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </Button>
      </div>
      <article className="paper mx-auto grid max-w-3xl gap-4 p-6 print:max-w-none print:p-0">
        <header className="grid justify-items-center gap-1 border-b-2 border-black pb-3 text-center">
          <p className="font-semibold text-lg">{schoolName}</p>
          <h1 className="font-bold text-2xl">{paper.name}</h1>
          <p className="text-sm">{t('tests.paperMeta', { count: paper.questions.length })}</p>
        </header>
        {paper.questions.map((q, i) => (
          <div key={q.id} className="break-inside-avoid">
            <QuestionCard question={q} number={i + 1} answers={false} tags={false} />
          </div>
        ))}
        <section aria-label={t('tests.answerKey')} className="grid gap-3 break-before-page pt-6">
          <h2 className="font-bold text-xl">
            {t('tests.answerKey')} · {paper.name}
          </h2>
          <ol className="grid grid-cols-4 gap-x-6 gap-y-1 text-sm sm:grid-cols-6">
            {paper.questions.map((q, i) => (
              <li key={q.id} className="tabular-nums">
                {i + 1}.{' '}
                <strong>{q.correctIndex === null ? '—' : (LETTERS[q.correctIndex] ?? '—')}</strong>
              </li>
            ))}
          </ol>
          {paper.questions.some((q) => q.explanation) && (
            <div className="grid gap-2 pt-2 text-sm">
              <h3 className="font-semibold">{t('tests.explanations')}</h3>
              {paper.questions.map((q, i) =>
                q.explanation ? (
                  <div key={q.id} className="break-inside-avoid">
                    <strong>{i + 1}.</strong> <MathText text={q.explanation} />
                  </div>
                ) : null,
              )}
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
