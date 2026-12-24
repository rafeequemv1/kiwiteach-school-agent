import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { clock } from '../online-tests/exam-runner';
import { ScoreCard } from '../online-tests/score-card';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { useMockResult } from './use-mock-tests';

type Filter = 'all' | 'wrong' | 'blank';

/** A submitted mock test: score, subject by subject, then every question with the answer and why. */
export function MockResult({ attemptId, onBack }: { attemptId: string; onBack: () => void }) {
  const result = useMockResult(attemptId);
  const [filter, setFilter] = useState<Filter>('all');
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <QuietButton onClick={onBack} className="inline-flex items-center gap-1 justify-self-start">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('mock.back')}
      </QuietButton>
      {result.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : result.isError ? (
        <p role="alert">{failureText(result.error)}</p>
      ) : (
        <>
          <h1 className="font-semibold text-xl tracking-tight">{result.data.test.title}</h1>
          <ScoreCard result={result.data.result} />
          {result.data.result.durationSeconds !== null && (
            <p className="text-kiwi-muted text-sm">
              {t('mock.took', { time: clock(result.data.result.durationSeconds) })}
            </p>
          )}
          {result.data.subjects.length > 1 && (
            <div className="overflow-x-auto rounded-2xl border border-kiwi-border bg-kiwi-surface">
              <table className="w-full text-sm">
                <thead className="text-kiwi-muted text-xs">
                  <tr className="border-kiwi-border border-b text-left">
                    <th className="px-4 py-2 font-medium">{t('mock.subject')}</th>
                    <th className="px-4 py-2 text-right font-medium">{t('mock.right')}</th>
                    <th className="px-4 py-2 text-right font-medium">{t('mock.wrong')}</th>
                    <th className="px-4 py-2 text-right font-medium">{t('mock.blank')}</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {result.data.subjects.map((s) => (
                    <tr key={s.subject} className="border-kiwi-border border-b last:border-0">
                      <td className="px-4 py-2">{s.subject}</td>
                      <td className="px-4 py-2 text-right">{s.correct}</td>
                      <td className="px-4 py-2 text-right">{s.wrong}</td>
                      <td className="px-4 py-2 text-right">{s.unattempted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <fieldset className="flex flex-wrap gap-1">
            <legend className="sr-only">{t('mock.show')}</legend>
            {(['all', 'wrong', 'blank'] as const).map((f) => (
              <QuietButton
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={filter === f ? 'bg-kiwi-hover' : ''}
              >
                {t(`mock.filter.${f}`)}
              </QuietButton>
            ))}
          </fieldset>
          {result.data.questions.map((q, i) => {
            const wrong = q.chosen !== null && q.chosen !== q.correctIndex;
            if (filter === 'wrong' && !wrong) return null;
            if (filter === 'blank' && q.chosen !== null) return null;
            return (
              <QuestionCard
                flaggable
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
            );
          })}
        </>
      )}
    </div>
  );
}
