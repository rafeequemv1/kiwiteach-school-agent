import type { EditReviewBody, ResponseOf, routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from './errors';
import {
  correctionOf,
  QuestionFields,
  questionDraftOf,
  questionDraftValid,
} from './question-fields';
import { draftOf, notesOf, ReviewFields } from './review-fields';
import { useEditReview } from './use-review';

type Review = ResponseOf<typeof routes.myReviews>['reviews'][number];

/** Change a review, and correct the question it was about. */
export function EditReview({ review, onClose }: { review: Review; onClose: () => void }) {
  const { mark, question } = review;
  const [draft, setDraft] = useState(() => draftOf(mark));
  const [fields, setFields] = useState(() => questionDraftOf(question));
  const edit = useEditReview();

  function save(e: FormEvent) {
    e.preventDefault();
    const fix = correctionOf(question, fields);
    const body: z.input<typeof EditReviewBody> = {
      flags: draft.flags,
      notes: notesOf(draft),
      ...(draft.rating !== null && { qualityRating: draft.rating }),
      ...(draft.difficulty !== null && { difficulty: draft.difficulty }),
      ...(Object.keys(fix).length > 0 && { question: fix }),
    };
    edit.mutate({ markId: mark.id, body }, { onSuccess: onClose });
  }

  return (
    <form
      onSubmit={save}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <ReviewFields draft={draft} onChange={setDraft} hasFigure={!!question.figureUrl} />
      <QuestionFields question={question} draft={fields} onChange={setFields} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        {edit.error && (
          <p role="alert" className="mr-auto text-rose-600 text-sm">
            {failureText(edit.error)}
          </p>
        )}
        <QuietButton type="button" onClick={onClose}>
          {t('review.cancel')}
        </QuietButton>
        <Button type="submit" disabled={edit.isPending || !questionDraftValid(question, fields)}>
          {edit.isPending ? t('review.saving') : t('review.save')}
        </Button>
      </div>
    </form>
  );
}
