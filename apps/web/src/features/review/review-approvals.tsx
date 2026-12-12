import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from './errors';
import { rupees } from './money';
import { QuestionEdit } from './question-edit';
import {
  APPROVE,
  DarkSwitch,
  EMPTY_TEXT,
  FilterChip,
  FlagChips,
  ItemRow,
  PANE_HEAD,
  PANE_TITLE,
  ReviewerBox,
  ReviewHeader,
  SMALL_ACTION,
  StatusChip,
} from './review-ui';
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

/**
 * For KiwiTeach operators, the old Review page: the header with the status
 * switch and outcome chips, then reviewers on the left, their reviews in the
 * middle and the chosen review on the right, to approve, dismiss or act on
 * by fixing the question.
 */
export function ReviewApprovals() {
  const [status, setStatus] = useState<Status>('open');
  const [reviewerId, setReviewerId] = useState('');
  const [flagged, setFlagged] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const reviewers = useAdminReviewers();
  const filters: AdminFilters = {
    status,
    ...(reviewerId && { reviewerId }),
    ...(flagged && { flagged: 'true' }),
  };
  const reviews = useAdminReviews(filters);
  const list = reviews.data?.pages.flatMap((p) => p.reviews) ?? [];
  const total = reviews.data?.pages[0]?.total ?? 0;
  const current = list.find((r) => r.mark.id === selected) ?? list[0] ?? null;
  const people = reviewers.data?.reviewers ?? [];
  const who = people.find((r) => r.id === reviewerId);

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <ReviewHeader
        title={t('reviewUi.title')}
        hint={t('reviewUi.hint')}
        refreshing={reviews.isFetching}
        onRefresh={() => {
          void reviews.refetch();
          void reviewers.refetch();
        }}
        switcher={
          <DarkSwitch
            label={t('admin.status')}
            options={STATUSES.map((s) => ({ id: s, label: t(`admin.status.${s}`) }))}
            value={status}
            onChange={setStatus}
          />
        }
      >
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <FilterChip on={!flagged} onClick={() => setFlagged(false)}>
            {t('reviewUi.allOutcomes')}
          </FilterChip>
          <FilterChip on={flagged} tone="rose" onClick={() => setFlagged(true)}>
            {t('reviewUi.hasIssues')}
          </FilterChip>
          <span className="ml-auto font-semibold text-[10px] text-kiwi-muted tabular-nums">
            {reviews.data ? t('admin.count', { count: total }) : t('common.loading')}
          </span>
        </div>
      </ReviewHeader>
      <div className="flex min-h-[32rem] min-w-0 flex-1 flex-col lg:flex-row">
        <aside className="flex max-h-[40vh] min-h-0 w-full shrink-0 flex-col border-kiwi-border border-b bg-kiwi-surface lg:max-h-none lg:w-[240px] lg:border-r lg:border-b-0">
          <div className={PANE_HEAD}>
            <p className={PANE_TITLE}>{t('reviewUi.reviewers', { count: people.length })}</p>
          </div>
          <ul aria-label={t('reviewUi.reviewersList')} className="min-h-0 flex-1 overflow-y-auto">
            <ReviewerRow
              active={!reviewerId}
              name={t('admin.allReviewers')}
              lines={[
                t('reviewUi.reviewCount', { count: people.reduce((n, r) => n + r.reviewCount, 0) }),
              ]}
              onSelect={() => setReviewerId('')}
            />
            {people.map((r) => (
              <ReviewerRow
                key={r.id}
                active={r.id === reviewerId}
                name={r.name ?? r.email}
                sub={r.name ? r.email : undefined}
                lines={[
                  t('reviewUi.reviewerLine', {
                    reviews: r.reviewCount,
                    open: r.openCount,
                    flagged: r.flaggedCount,
                  }),
                  t('reviewUi.dueLine', { due: rupees(r.dueRupees), paid: rupees(r.paidRupees) }),
                ]}
                due={r.dueRupees > 0}
                onSelect={() => setReviewerId(r.id)}
              />
            ))}
          </ul>
        </aside>
        <aside className="flex min-h-0 w-full shrink-0 flex-col border-kiwi-border border-b bg-kiwi-surface-muted/80 lg:w-[340px] lg:border-r lg:border-b-0">
          <div className={PANE_HEAD}>
            <p className={PANE_TITLE}>{t('reviewUi.reviewsPane')}</p>
            <p className="truncate text-[10px] text-kiwi-faint">
              {who ? (who.name ?? who.email) : t('admin.allReviewers')}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {reviews.isPending && <p className={EMPTY_TEXT}>{t('common.loading')}</p>}
            {reviews.isError && (
              <p className="px-3 py-6 text-center text-rose-700 text-xs">
                {failureText(reviews.error)}
              </p>
            )}
            {reviews.data && list.length === 0 && <p className={EMPTY_TEXT}>{t('admin.none')}</p>}
            <ul className="divide-y divide-kiwi-border">
              {list.map((r) => (
                <ItemRow
                  key={r.mark.id}
                  label={t('admin.reviewBy', { name: r.reviewer.name ?? r.reviewer.email })}
                  text={r.question.questionText}
                  active={current?.mark.id === r.mark.id}
                  onSelect={() => setSelected(r.mark.id)}
                  chips={
                    <>
                      <StatusChip status={r.mark.status} />
                      <FlagChips mark={r.mark} />
                    </>
                  }
                  meta={`${r.chapterName ?? '—'} · ${r.reviewer.name ?? r.reviewer.email} · ${day(r.mark.createdAt)}`}
                />
              ))}
            </ul>
            {reviews.hasNextPage && (
              <div className="p-3 text-center">
                <button
                  type="button"
                  className={SMALL_ACTION}
                  disabled={reviews.isFetchingNextPage}
                  onClick={() => reviews.fetchNextPage()}
                >
                  {reviews.isFetchingNextPage ? t('common.loading') : t('bank.loadMore')}
                </button>
              </div>
            )}
          </div>
        </aside>
        <section className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-kiwi-surface p-4 sm:p-5">
          {current ? (
            <ReviewDetail key={current.mark.id} review={current} />
          ) : (
            <p className="flex h-full min-h-[200px] items-center justify-center font-semibold text-[11px] text-kiwi-faint uppercase tracking-wider">
              {t('reviewUi.pick')}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ReviewerRow({
  active,
  name,
  sub,
  lines,
  due,
  onSelect,
}: {
  active: boolean;
  name: string;
  sub?: string;
  lines: string[];
  due?: boolean;
  onSelect: () => void;
}) {
  return (
    <li
      className={`border-kiwi-border border-b ${active ? 'bg-indigo-50 dark:bg-indigo-400/10' : ''}`}
    >
      <button
        type="button"
        aria-current={active || undefined}
        onClick={onSelect}
        className="flex w-full flex-col gap-0.5 px-3 py-2.5 text-left hover:bg-kiwi-hover"
      >
        <span className="truncate font-semibold text-[12px] text-kiwi-text">{name}</span>
        {sub && <span className="truncate text-[9px] text-kiwi-faint">{sub}</span>}
        {lines.map((line, i) => (
          <span
            key={line}
            className={`text-[10px] tabular-nums ${
              i === 1 && due
                ? 'font-semibold text-amber-700 dark:text-amber-400'
                : 'text-kiwi-muted'
            }`}
          >
            {line}
          </span>
        ))}
      </button>
    </li>
  );
}

function ReviewDetail({ review }: { review: Review }) {
  const [editing, setEditing] = useState(false);
  const resolve = useResolveReview();
  const { mark, question, reviewer } = review;
  const act = (status: 'open' | 'approved' | 'dismissed') =>
    resolve.mutate({ markId: mark.id, status });
  return (
    <article
      aria-label={t('admin.reviewBy', { name: reviewer.name ?? reviewer.email })}
      className="mx-auto grid max-w-3xl gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold text-[9px] text-kiwi-faint uppercase tracking-widest">
            {t('reviewUi.details')}
          </p>
          <p className="mt-0.5 font-medium text-[11px] text-kiwi-text-2">
            {review.chapterName ?? '—'} · {day(mark.createdAt)} ·{' '}
            {t(`review.status.${mark.status}`)}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {mark.status === 'open' ? (
            <>
              <button
                type="button"
                className={APPROVE}
                disabled={resolve.isPending}
                onClick={() => act('approved')}
              >
                {t('admin.approve')}
              </button>
              <button
                type="button"
                className={SMALL_ACTION}
                disabled={resolve.isPending}
                onClick={() => act('dismissed')}
              >
                {t('admin.dismiss')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={SMALL_ACTION}
              disabled={resolve.isPending}
              onClick={() => act('open')}
            >
              {t('admin.reopen')}
            </button>
          )}
          <button type="button" className={SMALL_ACTION} onClick={() => setEditing((v) => !v)}>
            {t('admin.editQuestion')}
          </button>
        </div>
      </div>
      {resolve.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(resolve.error)}
        </p>
      )}
      <ReviewerBox name={reviewer.name ?? reviewer.email} email={reviewer.email} mark={mark} />
      {editing ? (
        <QuestionEdit question={question} onClose={() => setEditing(false)} />
      ) : (
        <QuestionCard question={question} number={1} />
      )}
    </article>
  );
}
