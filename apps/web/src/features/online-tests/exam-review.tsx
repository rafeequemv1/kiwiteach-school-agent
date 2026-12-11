import { ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { ScoreCard } from './score-card';
import { useExamReview } from './use-online-tests';

/** After results are out: every question with the right answer, the student's answer and why. */
export function ExamReview({ code, onBack }: { code: string; onBack: () => void }) {
  const review = useExamReview(code);
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <QuietButton onClick={onBack} className="inline-flex items-center gap-1 justify-self-start">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('take.backToTest')}
      </QuietButton>
      {review.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : review.isError ? (
        <p role="alert">{failureText(review.error)}</p>
      ) : (
        <>
          <h1 className="font-semibold text-xl tracking-tight">{review.data.exam.name}</h1>
          <ScoreCard result={review.data.result} />
          {review.data.questions.map((q, i) => (
            <QuestionCard
              key={q.id}
              question={q}
              number={i + 1}
              tags={false}
              selected={q.chosen}
              footer={
                q.chosen === null && (
                  <p className="text-kiwi-muted text-sm">{t('take.notAnswered')}</p>
                )
              }
            />
          ))}
        </>
      )}
    </div>
  );
}
