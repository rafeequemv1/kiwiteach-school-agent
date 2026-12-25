import { hasAnswer } from '@kiwiteach/questions/scoring';
import type { ReviewQuestion } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { ScoreCard } from './score-card';
import { useExamReview } from './use-online-tests';
import { when } from './when';

/**
 * After results are out: every question with the student's answer and, once
 * the test has closed for everyone, the right answer and why.
 */
export function ExamReview({
  code,
  attempt,
  onBack,
}: {
  code: string;
  attempt?: number;
  onBack: () => void;
}) {
  const review = useExamReview(code, attempt);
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
          {review.data.exam.maxAttempts > 1 && (
            <p className="text-kiwi-muted text-sm">
              {t('exams.attemptN', { n: review.data.attemptNo })}
            </p>
          )}
          <ScoreCard result={review.data.result} />
          {keyHidden(review.data.questions) && (
            <p role="status" className="rounded-xl bg-kiwi-hover px-4 py-3 text-sm">
              {t('take.answersLater', { time: when(review.data.answersAt) })}
            </p>
          )}
          {review.data.questions.map((q, i) => (
            <QuestionCard
              flaggable
              key={q.id}
              question={q}
              number={i + 1}
              tags={false}
              answers={hasAnswer(q)}
              selected={q.chosen}
              footer={
                q.chosen === null ? (
                  <p className="text-kiwi-muted text-sm">{t('take.notAnswered')}</p>
                ) : (
                  q.outcome &&
                  q.outcome.state !== 'skipped' && (
                    <p className="font-medium text-sm">
                      {t(`take.outcome.${q.outcome.state}`, { marks: q.outcome.marks })}
                    </p>
                  )
                )
              }
            />
          ))}
        </>
      )}
    </div>
  );
}

/** The server leaves the answers out until the test has closed for everyone. */
function keyHidden(questions: ReviewQuestion[]): boolean {
  return questions.length > 0 && !questions.some(hasAnswer);
}
