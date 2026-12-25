import { optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import type { AnswerValue, BankQuestion } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { picksOf, rightOptions, toggled } from './answer-value';
import { EnlargeButton, OptionPicture } from './figure-viewer';
import { MathText } from './math';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** A question's options: one to choose, or several when more than one may be right. */
export function QuestionOptions({
  question,
  selected,
  answers,
  onSelect,
  onAnswer,
}: {
  question: BankQuestion;
  selected: AnswerValue | null | undefined;
  /** Mark the right options. */
  answers: boolean;
  onSelect?: ((index: number) => void) | undefined;
  onAnswer?: ((value: AnswerValue | null) => void) | undefined;
}) {
  const several = question.kind === 'multi';
  const picks = picksOf(selected);
  const right = rightOptions(question, selected);
  const choose = several ? onAnswer && ((i: number) => onAnswer(toggled(selected, i))) : onSelect;
  return (
    <ol
      className="grid gap-1.5 sm:grid-cols-2"
      role={choose ? (several ? 'group' : 'radiogroup') : undefined}
      aria-label={choose ? t('take.yourAnswer') : undefined}
    >
      {question.options.map((option, i) => {
        const correct = answers && right.includes(i);
        const chosen = picks.includes(i);
        const wrong = answers && chosen && !correct;
        const images = optionImageUrlsAt(question.optionImageUrls, i);
        const tone = correct
          ? 'border-emerald-500/60 bg-emerald-500/10'
          : wrong
            ? 'border-kiwi-danger/60 bg-kiwi-danger/10'
            : chosen
              ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500'
              : 'border-kiwi-border';
        const body = (
          <>
            <span className="flex shrink-0 flex-col items-center gap-2">
              <span className="font-semibold text-kiwi-muted">{LETTERS[i] ?? i + 1}</span>
              {images[0] && (
                <EnlargeButton
                  src={images[0]}
                  alt={t('bank.figure', { label: LETTERS[i] ?? `${i + 1}` })}
                />
              )}
            </span>
            <span className="grid min-w-0 gap-1">
              {option && <MathText text={option} />}
              {images.map((src) => (
                <OptionPicture
                  key={src}
                  src={src}
                  alt={t('bank.figure', { label: LETTERS[i] ?? `${i + 1}` })}
                  tapOpens={!choose}
                  className="max-h-40 w-auto max-w-full rounded bg-white object-contain"
                />
              ))}
            </span>
            {correct && <span className="sr-only">{t('bank.answer')}</span>}
            {chosen && !choose && <span className="sr-only">{t('take.yourAnswer')}</span>}
          </>
        );
        return (
          // Options are positional (A, B, C, D).
          <li key={i} className="grid">
            {choose ? (
              <label
                className={`flex min-h-11 cursor-pointer gap-2 rounded-xl border px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-brand-500 hover:bg-kiwi-hover ${tone}`}
              >
                <input
                  type={several ? 'checkbox' : 'radio'}
                  name={`answer-${question.id}`}
                  className="sr-only"
                  checked={chosen}
                  onChange={() => choose(i)}
                />
                {body}
              </label>
            ) : (
              <div className={`flex gap-2 rounded-xl border px-3 py-2 text-sm ${tone}`}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
