import type { EditReviewBody, ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from './errors';
import { draftOf, notesOf, ReviewFields } from './review-fields';
import { useEditReview } from './use-review';

type Review = ResponseOf<typeof routes.myReviews>['reviews'][number];

const BOX =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 font-normal text-kiwi-text text-sm';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Change a review, and correct the question it was about. */
export function EditReview({ review, onClose }: { review: Review; onClose: () => void }) {
  const { mark, question } = review;
  const [draft, setDraft] = useState(() => draftOf(mark));
  const [text, setText] = useState(question.questionText);
  const [options, setOptions] = useState(question.options.join('\n'));
  const [correct, setCorrect] = useState(question.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(question.explanation ?? '');
  const edit = useEditReview();
  const optionList = options.split('\n').map((o) => o.trim());
  const optionsValid =
    optionList.length >= 2 && optionList.length <= 6 && optionList.every(Boolean);

  function save(e: FormEvent) {
    e.preventDefault();
    const body: z.input<typeof EditReviewBody> = {
      flags: draft.flags,
      notes: notesOf(draft),
      ...(draft.rating !== null && { qualityRating: draft.rating }),
      ...(draft.difficulty !== null && { difficulty: draft.difficulty }),
    };
    const fix: NonNullable<typeof body.question> = {};
    if (text.trim() !== question.questionText.trim()) fix.questionText = text;
    if (optionList.join('\n') !== question.options.join('\n')) fix.options = optionList;
    if (correct !== question.correctIndex) fix.correctIndex = correct;
    if (explanation !== (question.explanation ?? '')) fix.explanation = explanation;
    if (Object.keys(fix).length > 0) body.question = fix;
    edit.mutate({ markId: mark.id, body }, { onSuccess: onClose });
  }

  return (
    <form
      onSubmit={save}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <ReviewFields draft={draft} onChange={setDraft} hasFigure={!!question.figureUrl} />
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.questionText')}
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} className={BOX} />
      </label>
      {question.options.length > 0 && (
        <>
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('review.options')}
            <textarea
              rows={Math.max(4, optionList.length)}
              value={options}
              onChange={(e) => setOptions(e.target.value)}
              className={BOX}
            />
          </label>
          <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
            {t('review.correctOption')}
            <select
              value={correct}
              onChange={(e) => setCorrect(Number(e.target.value))}
              className={`${BOX} py-1`}
            >
              {optionList.map((_, i) => (
                <option key={LETTERS[i] ?? i} value={i}>
                  {LETTERS[i]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.explanation')}
        <textarea
          rows={3}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className={BOX}
        />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {edit.error && (
          <p role="alert" className="mr-auto text-rose-600 text-sm">
            {failureText(edit.error)}
          </p>
        )}
        <QuietButton type="button" onClick={onClose}>
          {t('review.cancel')}
        </QuietButton>
        <Button
          type="submit"
          disabled={
            edit.isPending || !text.trim() || (question.options.length > 0 && !optionsValid)
          }
        >
          {edit.isPending ? t('review.saving') : t('review.save')}
        </Button>
      </div>
    </form>
  );
}
