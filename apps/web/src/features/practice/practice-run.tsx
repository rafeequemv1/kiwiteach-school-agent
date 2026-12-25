import type { BankQuestion, ChosenOptions, PracticeSetResponse } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { ScoreCard } from '../online-tests/score-card';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { readDraft, usePracticeSet, useSubmitPractice, writeDraft } from './use-practice';

/** A practice set: answer each question (with the answer right away, if chosen), then the score. */
export function PracticeRun({ schoolId, practiceId }: { schoolId: string; practiceId: string }) {
  const set = usePracticeSet(schoolId, practiceId);
  if (set.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (set.isError) return <p role="alert">{failureText(set.error)}</p>;
  if (set.data.practice.status === 'submitted') return <PracticeResult set={set.data} />;
  return <Answering schoolId={schoolId} set={set.data} />;
}

function Answering({ schoolId, set }: { schoolId: string; set: PracticeSetResponse }) {
  const { practice, questions } = set;
  const submit = useSubmitPractice(schoolId, practice.id);
  const [answers, setAnswers] = useState<ChosenOptions>(() => readDraft(practice.id));
  const instant = practice.feedback === 'instant';
  const done = Object.keys(answers).length;

  function choose(q: BankQuestion, i: number) {
    // With instant feedback the first choice stands: the answer is showing.
    if (instant && answers[q.id] !== undefined) return;
    const next = { ...answers, [q.id]: i };
    setAnswers(next);
    writeDraft(practice.id, next);
  }

  return (
    <>
      <header className="grid gap-1">
        <h1 className="font-semibold text-xl tracking-tight">{practice.title}</h1>
        <p className="text-kiwi-muted text-sm">
          {t('practice.progress', { done, total: questions.length })} ·{' '}
          {t(`practice.feedback.${practice.feedback}`)}
        </p>
      </header>
      {questions.map((q, i) => {
        const chosen = answers[q.id] ?? null;
        const shown = instant && chosen !== null;
        return (
          <QuestionCard
            flaggable
            key={q.id}
            question={q}
            number={i + 1}
            tags={false}
            answers={shown}
            selected={chosen}
            onSelect={shown ? undefined : (option) => choose(q, option)}
            footer={
              shown && (
                <p
                  className={`font-medium text-sm ${chosen === q.correctIndex ? 'text-brand-700 dark:text-brand-400' : 'text-kiwi-danger'}`}
                >
                  {chosen === q.correctIndex ? t('practice.right') : t('practice.wrong')}
                </p>
              )
            }
          />
        );
      })}
      {submit.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(submit.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => submit.mutate(answers)} disabled={submit.isPending}>
          {t(submit.isPending ? 'practice.submitting' : 'practice.submit')}
        </Button>
        {done < questions.length && (
          <span className="text-kiwi-muted text-sm">
            {t('practice.unanswered', { n: questions.length - done })}
          </span>
        )}
      </div>
    </>
  );
}

type Filter = 'all' | 'wrong' | 'blank';

function PracticeResult({ set }: { set: PracticeSetResponse }) {
  const { practice, questions, answers } = set;
  const [filter, setFilter] = useState<Filter>('all');
  const correct = practice.correct ?? 0;
  const wrong = practice.wrong ?? 0;
  return (
    <>
      <h1 className="font-semibold text-xl tracking-tight">{practice.title}</h1>
      <ScoreCard
        result={{
          score: correct,
          maxScore: practice.questionCount,
          correct,
          wrong,
          unattempted: practice.unattempted ?? 0,
        }}
      />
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
      {questions.map((q, i) => {
        const chosen = answers[q.id] ?? null;
        if (filter === 'wrong' && (chosen === null || chosen === q.correctIndex)) return null;
        if (filter === 'blank' && chosen !== null) return null;
        return (
          <QuestionCard
            flaggable
            key={q.id}
            question={q}
            number={i + 1}
            tags={false}
            selected={chosen}
            footer={
              chosen === null && <p className="text-kiwi-muted text-sm">{t('take.notAnswered')}</p>
            }
          />
        );
      })}
    </>
  );
}
