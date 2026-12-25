import { answerText } from '@kiwiteach/questions/scoring';
import type { AnswerValue, BankQuestion } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { flipSign, typed } from './answer-value';

/** The answer of a question answered with a number: a box to type in, or what was typed and the key. */
export function NumberAnswer({
  question,
  value,
  answers,
  onAnswer,
}: {
  question: BankQuestion;
  value: AnswerValue | null | undefined;
  answers: boolean;
  onAnswer?: ((value: AnswerValue | null) => void) | undefined;
}) {
  const given = typeof value === 'string' ? value : '';
  if (onAnswer) {
    // A phone's number keys may have no minus sign, so it has a button of its own.
    return (
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('take.yourAnswer')}
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={given}
            placeholder={t('take.typeNumber')}
            onChange={(e) => {
              const next = typed(e.target.value);
              if (next !== undefined) onAnswer(next);
            }}
            className="h-11 w-52 rounded-xl border border-kiwi-border bg-kiwi-surface px-3 font-semibold text-base text-kiwi-text tabular-nums"
          />
        </label>
        <button
          type="button"
          aria-label={t('take.changeSign')}
          onClick={() => onAnswer(typed(flipSign(given)) ?? null)}
          className="h-11 min-w-11 rounded-xl border border-kiwi-border px-3 font-semibold hover:bg-kiwi-hover"
        >
          +/−
        </button>
      </div>
    );
  }
  const right = answers ? answerText(question) : null;
  if (!given && right === null) return null;
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      {given && (
        <p>
          {t('take.yourAnswer')}: <strong className="tabular-nums">{given}</strong>
        </p>
      )}
      {right !== null && (
        <p className="text-emerald-700 dark:text-emerald-300">
          {t('bank.answerIs', { value: right })}
        </p>
      )}
    </div>
  );
}
