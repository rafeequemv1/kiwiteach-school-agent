import { ApiCallError, type BankQuestion, REVIEW_MIN_MS } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from './errors';
import { emptyDraft, notesOf, ReviewFields } from './review-fields';
import { useActiveTime, useSubmitReview } from './use-review';

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The form under the question in the review queue. Mount it with key={question.id}. */
export function ReviewForm({
  question,
  onDone,
  onSkip,
}: {
  question: BankQuestion;
  onDone: () => void;
  onSkip: () => void;
}) {
  const [draft, setDraft] = useState(emptyDraft);
  const time = useActiveTime(question.id);
  const submit = useSubmitReview();
  const ready =
    draft.rating !== null && draft.difficulty !== null && time.elapsedMs >= REVIEW_MIN_MS;
  const hasFigure = !!question.figureUrl || Object.keys(question.stemImageUrls).length > 0;

  function send() {
    if (draft.rating === null || draft.difficulty === null) return;
    submit.mutate(
      {
        questionId: question.id,
        flags: draft.flags,
        notes: notesOf(draft),
        qualityRating: draft.rating,
        difficulty: draft.difficulty,
        startedAt: time.startedAt,
        durationMs: Math.max(REVIEW_MIN_MS, Math.round(time.elapsedMs)),
      },
      {
        onSuccess: onDone,
        onError: (err) => {
          if (err instanceof ApiCallError && err.code === 'already_reviewed') {
            setTimeout(onDone, 1500);
          }
        },
      },
    );
  }

  return (
    <form
      aria-label={t('review.tab.queue')}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <ReviewFields draft={draft} onChange={setDraft} hasFigure={hasFigure} />
      <div className="flex flex-wrap items-center gap-3 border-kiwi-border border-t pt-4">
        <span className="text-kiwi-muted text-xs" title={t('review.timer')}>
          <span className="sr-only">{t('review.timer')}: </span>
          <span className="font-mono text-kiwi-text text-sm tabular-nums">
            {clock(time.elapsedMs)}
          </span>
          {time.hidden && <span className="ml-2">{t('review.paused')}</span>}
        </span>
        <span className="flex-1" />
        <QuietButton type="button" onClick={onSkip} disabled={submit.isPending}>
          {t('review.skip')}
        </QuietButton>
        <Button type="submit" disabled={!ready || submit.isPending}>
          {submit.isPending ? t('review.submitting') : t('review.submit')}
        </Button>
      </div>
      {!ready && <p className="text-kiwi-muted text-xs">{t('review.needs')}</p>}
      {submit.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(submit.error)}
        </p>
      )}
    </form>
  );
}
