import type { Answers, PaperQuestion } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { isGiven } from '../question-bank/answer-value';

/** Every question as a numbered button: answered, marked for review, current. */
export function Palette({
  questions,
  answers,
  marked,
  current,
  onOpen,
}: {
  questions: PaperQuestion[];
  answers: Answers;
  marked: Set<string>;
  current: number;
  onOpen: (index: number) => void;
}) {
  const answered = questions.filter((q) => isGiven(answers[q.id])).length;
  const markedCount = questions.filter((q) => marked.has(q.id)).length;
  return (
    <nav aria-label={t('take.palette')} className="grid gap-3">
      <h2 className="font-semibold text-sm">{t('take.palette')}</h2>
      <p className="text-kiwi-muted text-xs">
        {t('take.legend', {
          answered,
          marked: markedCount,
          left: questions.length - answered,
        })}
      </p>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5">
        {questions.map((q, i) => {
          const done = isGiven(answers[q.id]);
          const flag = marked.has(q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => onOpen(i)}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`${i + 1}${done ? `, ${t('take.isAnswered')}` : ''}${flag ? `, ${t('take.isMarked')}` : ''}`}
                className={`relative grid size-10 w-full place-items-center rounded-lg border font-medium text-sm tabular-nums ${
                  done
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-kiwi-border bg-kiwi-surface hover:bg-kiwi-hover'
                } ${i === current ? 'outline-2 outline-brand-500 outline-offset-2' : ''}`}
              >
                {i + 1}
                {flag && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 right-0.5 size-2 rounded-full bg-amber-500"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
