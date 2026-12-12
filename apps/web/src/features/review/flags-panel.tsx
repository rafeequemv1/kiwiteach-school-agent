import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { MathText } from '../question-bank/math';
import { failureText } from './errors';
import { QuestionEdit } from './question-edit';
import { QuestionReports } from './question-reports';
import { EMPTY_TEXT, FlagChips, SMALL_ACTION } from './review-ui';
import { useAdminReviews, useResolveReview } from './use-review-admin';

type Review = ResponseOf<typeof routes.adminReviews>['reviews'][number];
type Tab = 'teacher' | 'reviewer';

/**
 * The old Flags page: a segmented switch between the teachers' reports
 * (out of syllabus, wrong answer …) and the reviewer queue (reviews that
 * raised a problem and wait for a decision).
 */
export function FlagsPanel() {
  const [tab, setTab] = useState<Tab>('teacher');
  return (
    <div className="flex min-h-0 min-w-0 flex-col bg-kiwi-surface-muted/50">
      <div className="shrink-0 border-kiwi-border border-b bg-kiwi-surface px-4 py-2.5 md:px-5">
        <fieldset className="inline-flex gap-1 rounded-xl border border-kiwi-border bg-kiwi-surface-muted p-1">
          <legend className="sr-only">{t('flags.views')}</legend>
          {(['teacher', 'reviewer'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="rounded-lg px-3 py-2 font-semibold text-[11px] text-kiwi-text-2 transition-colors hover:bg-kiwi-hover aria-pressed:bg-zinc-900 aria-pressed:text-white aria-pressed:shadow-sm dark:aria-pressed:bg-white dark:aria-pressed:text-zinc-900"
            >
              {t(`flags.tab.${id}`)}
            </button>
          ))}
        </fieldset>
      </div>
      {tab === 'teacher' ? <QuestionReports /> : <ReviewerQueue />}
    </div>
  );
}

/** Flagged reviews still waiting, as the old reviewer-queue cards. */
function ReviewerQueue() {
  const reviews = useAdminReviews({ status: 'open', flagged: 'true' });
  const list = reviews.data?.pages.flatMap((p) => p.reviews) ?? [];
  return (
    <div className="grid gap-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
        <div>
          <h2 className="font-semibold text-kiwi-text text-sm">{t('flags.queueTitle')}</h2>
          <p className="text-[11px] text-kiwi-muted">{t('flags.queueHint')}</p>
        </div>
        <span className="font-semibold text-[10px] text-kiwi-muted tabular-nums">
          {t('admin.count', { count: reviews.data?.pages[0]?.total ?? 0 })}
        </span>
      </div>
      {reviews.isPending && (
        <p className={`${EMPTY_TEXT} rounded-lg border border-kiwi-border bg-kiwi-surface`}>
          {t('common.loading')}
        </p>
      )}
      {reviews.isError && <p className="text-rose-600 text-sm">{failureText(reviews.error)}</p>}
      {reviews.data && list.length === 0 && (
        <p className={`${EMPTY_TEXT} rounded-lg border border-kiwi-border bg-kiwi-surface py-10`}>
          {t('flags.queueNone')}
        </p>
      )}
      {list.map((r) => (
        <QueueCard key={r.mark.id} review={r} />
      ))}
      {reviews.hasNextPage && (
        <button
          type="button"
          className={`${SMALL_ACTION} justify-self-center`}
          disabled={reviews.isFetchingNextPage}
          onClick={() => reviews.fetchNextPage()}
        >
          {t('bank.loadMore')}
        </button>
      )}
    </div>
  );
}

function QueueCard({ review }: { review: Review }) {
  const [editing, setEditing] = useState(false);
  const resolve = useResolveReview();
  const { mark, question, reviewer } = review;
  const name = reviewer.name ?? reviewer.email;
  return (
    <article
      aria-label={t('admin.reviewBy', { name })}
      className="rounded-lg border border-kiwi-border bg-kiwi-surface p-3.5 shadow-sm"
    >
      <div className="mb-2 min-w-0">
        <MathText
          text={question.questionText}
          className="line-clamp-3 font-semibold text-kiwi-text text-sm"
        />
        <p className="mt-1 font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
          {review.chapterName ?? '—'}
        </p>
      </div>
      <div className="mb-2 rounded-lg border border-indigo-100 bg-indigo-50/90 px-2.5 py-2 dark:border-indigo-400/20 dark:bg-indigo-400/10">
        <p className="font-black text-[9px] text-indigo-700 uppercase tracking-widest dark:text-indigo-300">
          {t('admin.reviewer')}
        </p>
        <p className="mt-0.5 font-bold text-indigo-950 text-sm dark:text-indigo-100">{name}</p>
        {mark.qualityRating !== null && (
          <p className="mt-0.5 font-semibold text-[11px] text-amber-600">
            {'★'.repeat(mark.qualityRating)}
            <span className="sr-only">{t('review.stars', { n: mark.qualityRating })}</span>
          </p>
        )}
      </div>
      <div className="mb-2 flex flex-wrap gap-1">
        <FlagChips mark={mark} />
      </div>
      {mark.notes && (
        <p className="mb-3 rounded-md border border-indigo-100 bg-indigo-50/80 px-2.5 py-1.5 text-[11px] text-indigo-950 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-100">
          {mark.notes}
        </p>
      )}
      {editing && <QuestionEdit question={question} onClose={() => setEditing(false)} />}
      <div className="flex flex-wrap justify-end gap-2">
        {resolve.error && (
          <p role="alert" className="mr-auto text-rose-600 text-xs">
            {failureText(resolve.error)}
          </p>
        )}
        <button
          type="button"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-[10px] text-emerald-800 uppercase tracking-wide hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300"
          disabled={resolve.isPending}
          onClick={() => resolve.mutate({ markId: mark.id, status: 'approved' })}
        >
          {t('admin.approve')}
        </button>
        <button
          type="button"
          className={SMALL_ACTION}
          disabled={resolve.isPending}
          onClick={() => resolve.mutate({ markId: mark.id, status: 'dismissed' })}
        >
          {t('admin.dismiss')}
        </button>
        <button
          type="button"
          className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-[10px] text-indigo-800 uppercase tracking-wide hover:bg-indigo-100 dark:border-indigo-400/30 dark:bg-indigo-400/10 dark:text-indigo-300"
          onClick={() => setEditing((v) => !v)}
        >
          {t('admin.editQuestion')}
        </button>
      </div>
    </article>
  );
}
