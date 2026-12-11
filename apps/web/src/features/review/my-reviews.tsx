import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { EditReview } from './edit-review';
import { MarkSummary, STATUS_TONE } from './mark-summary';
import { useMyReviews } from './use-review';

type Review = ResponseOf<typeof routes.myReviews>['reviews'][number];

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
        <MarkSummary mark={mark} />
      )}
    </div>
  );
}
