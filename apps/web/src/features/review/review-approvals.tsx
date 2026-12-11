import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from './errors';
import { MarkSummary, STATUS_TONE } from './mark-summary';
import { QuestionEdit } from './question-edit';
import {
  type AdminFilters,
  useAdminReviewers,
  useAdminReviews,
  useResolveReview,
} from './use-review-admin';

type Review = ResponseOf<typeof routes.adminReviews>['reviews'][number];
type Status = NonNullable<AdminFilters['status']>;
const STATUSES: Status[] = ['open', 'approved', 'dismissed', 'all'];

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** For KiwiTeach operators: every review, to approve, dismiss or act on by fixing the question. */
export function ReviewApprovals() {
  const [status, setStatus] = useState<Status>('open');
  const [reviewerId, setReviewerId] = useState('');
  const [flagged, setFlagged] = useState(true);
  const reviewers = useAdminReviewers();
  const filters: AdminFilters = {
    status,
    ...(reviewerId && { reviewerId }),
    ...(flagged && { flagged: 'true' }),
  };
  const reviews = useAdminReviews(filters);

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('admin.status')}
          className={`${SELECT} w-auto`}
          value={status}
          onChange={(e) => setStatus(e.target.value as Status)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`admin.status.${s}`)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('admin.reviewer')}
          className={`${SELECT} w-auto max-w-full`}
          value={reviewerId}
          onChange={(e) => setReviewerId(e.target.value)}
        >
          <option value="">{t('admin.allReviewers')}</option>
          {reviewers.data?.reviewers.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name ?? r.email}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={flagged} onChange={(e) => setFlagged(e.target.checked)} />
          {t('admin.flaggedOnly')}
        </label>
        {reviews.data && (
          <span className="ml-auto text-kiwi-muted text-sm">
            {t('admin.count', { count: reviews.data.pages[0]?.total ?? 0 })}
          </span>
        )}
      </div>
      {reviews.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : reviews.isError ? (
        <CenteredMessage>
          <span className="grid justify-items-center gap-3">
            {t('admin.loadFailed')}
            <Button onClick={() => reviews.refetch()}>{t('common.retry')}</Button>
          </span>
        </CenteredMessage>
      ) : (
        <>
          {reviews.data.pages[0]?.total === 0 && (
            <p className="py-10 text-center text-kiwi-muted text-sm">{t('admin.none')}</p>
          )}
          {reviews.data.pages
            .flatMap((p) => p.reviews)
            .map((r, i) => (
              <ApprovalItem key={r.mark.id} review={r} number={i + 1} />
            ))}
          {reviews.hasNextPage && (
            <Button
              className="justify-self-center"
              disabled={reviews.isFetchingNextPage}
              onClick={() => reviews.fetchNextPage()}
            >
              {reviews.isFetchingNextPage ? t('common.loading') : t('bank.loadMore')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function ApprovalItem({ review, number }: { review: Review; number: number }) {
  const [editing, setEditing] = useState(false);
  const resolve = useResolveReview();
  const { mark, question, reviewer } = review;
  const act = (status: 'open' | 'approved' | 'dismissed') =>
    resolve.mutate({ markId: mark.id, status });
  return (
    <article
      aria-label={t('admin.reviewBy', { name: reviewer.name ?? reviewer.email })}
      className="grid gap-3"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="font-medium">{review.chapterName}</span>
        <span className="text-kiwi-muted text-xs">
          {reviewer.name ?? reviewer.email} · {day(mark.createdAt)}
        </span>
        <span className={`text-xs ${STATUS_TONE[mark.status]}`}>
          {t(`review.status.${mark.status}`)}
        </span>
      </div>
      <MarkSummary mark={mark} />
      <QuestionCard question={question} number={number} />
      {editing ? (
        <QuestionEdit question={question} onClose={() => setEditing(false)} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {mark.status === 'open' ? (
            <>
              <Button disabled={resolve.isPending} onClick={() => act('approved')}>
                {t('admin.approve')}
              </Button>
              <QuietButton disabled={resolve.isPending} onClick={() => act('dismissed')}>
                {t('admin.dismiss')}
              </QuietButton>
            </>
          ) : (
            <QuietButton disabled={resolve.isPending} onClick={() => act('open')}>
              {t('admin.reopen')}
            </QuietButton>
          )}
          <QuietButton onClick={() => setEditing(true)}>{t('admin.editQuestion')}</QuietButton>
          {resolve.error && (
            <p role="alert" className="text-rose-600 text-sm">
              {failureText(resolve.error)}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
