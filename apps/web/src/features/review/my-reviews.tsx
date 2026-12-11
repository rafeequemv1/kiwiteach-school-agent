import { REVIEW_FLAGS, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { EditReview } from './edit-review';
import { useMyReviews } from './use-review';

type Review = ResponseOf<typeof routes.myReviews>['reviews'][number];

const STATUS_TONE = {
  open: 'text-kiwi-muted',
  approved: 'text-emerald-700 dark:text-emerald-400',
  dismissed: 'text-rose-700 dark:text-rose-300',
} as const;

/** The reviewer's own reviews, newest first, each one editable. */
export function MyReviews() {
  const mine = useMyReviews(undefined);
  if (mine.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (mine.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('bank.loadFailed')}
          <Button onClick={() => mine.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const reviews = mine.data.pages.flatMap((p) => p.reviews);
  if (reviews.length === 0) return <CenteredMessage>{t('review.noReviews')}</CenteredMessage>;
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-6">
      {reviews.map((r, i) => (
        <ReviewItem key={r.mark.id} review={r} number={i + 1} />
      ))}
      {mine.hasNextPage && (
        <Button
          className="justify-self-center"
          disabled={mine.isFetchingNextPage}
          onClick={() => mine.fetchNextPage()}
        >
          {mine.isFetchingNextPage ? t('common.loading') : t('bank.loadMore')}
        </Button>
      )}
    </div>
  );
}

function ReviewItem({ review, number }: { review: Review; number: number }) {
  const [editing, setEditing] = useState(false);
  const { mark, question } = review;
  const flags = REVIEW_FLAGS.filter((f) => mark.flags[f]);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="font-medium">{review.chapterName}</span>
        <span className={`text-xs ${STATUS_TONE[mark.status]}`}>
          {t(`review.status.${mark.status}`)}
        </span>
        <span className="flex-1" />
        {!editing && <QuietButton onClick={() => setEditing(true)}>{t('review.edit')}</QuietButton>}
      </div>
      <QuestionCard question={question} number={number} />
      {editing ? (
        <EditReview review={review} onClose={() => setEditing(false)} />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {mark.qualityRating !== null && (
            <span>
              <span className="sr-only">
                {t('review.rating')}: {t('review.stars', { n: mark.qualityRating })}
              </span>
              <span aria-hidden="true" className="text-amber-500">
                {'★'.repeat(mark.qualityRating)}
                <span className="text-kiwi-muted">{'★'.repeat(5 - mark.qualityRating)}</span>
              </span>
            </span>
          )}
          {mark.difficulty && (
            <span className="rounded-full border border-kiwi-border px-2 py-0.5">
              {mark.difficulty}
            </span>
          )}
          {flags.length === 0 ? (
            <span className="text-emerald-700 dark:text-emerald-400">{t('review.looksGood')}</span>
          ) : (
            flags.map((f) => (
              <span
                key={f}
                className="rounded-full bg-rose-500/10 px-2 py-0.5 text-rose-700 dark:text-rose-300"
              >
                {t(`review.flag.${f}`)}
              </span>
            ))
          )}
          {mark.notes && <span className="text-kiwi-text-2">{mark.notes}</span>}
        </div>
      )}
    </div>
  );
}
