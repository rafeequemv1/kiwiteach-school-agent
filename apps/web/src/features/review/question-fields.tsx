import { answerText } from '@kiwiteach/questions/scoring';
import { type BankQuestion, isWideKind, type QuestionCorrection } from '@kiwiteach/shared';
import type * as z from 'zod';
import { t } from '../../i18n';

const BOX =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 font-normal text-kiwi-text text-sm';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export interface QuestionDraft {
  text: string;
  options: string;
  correct: number;
  explanation: string;
}

export const questionDraftOf = (q: BankQuestion): QuestionDraft => ({
  text: q.questionText,
  options: q.options.join('\n'),
  correct: q.correctIndex ?? 0,
  explanation: q.explanation ?? '',
});

const optionLines = (d: QuestionDraft) => d.options.split('\n').map((o) => o.trim());

/** True when the draft can be saved: some text, and 2-6 non-empty options if it has options. */
export function questionDraftValid(q: BankQuestion, d: QuestionDraft): boolean {
  const lines = optionLines(d);
  const optionsOk = lines.length >= 2 && lines.length <= 6 && lines.every(Boolean);
  // Several right options are kept by position, so none may be added or taken away.
  const countOk = q.kind !== 'multi' || lines.length === q.options.length;
  return !!d.text.trim() && (q.options.length === 0 || (optionsOk && countOk));
}

/** Only what changed, as the API's correction body. */
export function correctionOf(
  q: BankQuestion,
  d: QuestionDraft,
): z.input<typeof QuestionCorrection> {
  const lines = optionLines(d);
  const fix: z.input<typeof QuestionCorrection> = {};
  if (d.text.trim() !== q.questionText.trim()) fix.questionText = d.text;
  if (q.options.length > 0 && lines.join('\n') !== q.options.join('\n')) fix.options = lines;
  if (!isWideKind(q.kind) && q.options.length > 0 && d.correct !== q.correctIndex)
    fix.correctIndex = d.correct;
  if (d.explanation !== (q.explanation ?? '')) fix.explanation = d.explanation;
  return fix;
}

/** Text, options, answer and explanation of a bank question, for correcting it. */
export function QuestionFields({
  question,
  draft,
  onChange,
}: {
  question: BankQuestion;
  draft: QuestionDraft;
  onChange: (draft: QuestionDraft) => void;
}) {
  const set = (patch: Partial<QuestionDraft>) => onChange({ ...draft, ...patch });
  const lines = optionLines(draft);
  const wide = isWideKind(question.kind);
  return (
    <>
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.questionText')}
        <textarea
          rows={4}
          value={draft.text}
          onChange={(e) => set({ text: e.target.value })}
          className={BOX}
        />
      </label>
      {question.options.length > 0 && (
        <>
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('review.options')}
            <textarea
              rows={Math.max(4, lines.length)}
              value={draft.options}
              onChange={(e) => set({ options: e.target.value })}
              className={BOX}
            />
          </label>
          {!wide && (
            <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
              {t('review.correctOption')}
              <select
                value={draft.correct}
                onChange={(e) => set({ correct: Number(e.target.value) })}
                className={`${BOX} py-1`}
              >
                {lines.map((_, i) => (
                  <option key={LETTERS[i] ?? i} value={i}>
                    {LETTERS[i]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {wide && (
        <p className="text-kiwi-muted text-xs">
          {t('review.answerFixed', { value: answerText(question) ?? '—' })}
        </p>
      )}
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.explanation')}
        <textarea
          rows={3}
          value={draft.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
          className={BOX}
        />
      </label>
    </>
  );
}
