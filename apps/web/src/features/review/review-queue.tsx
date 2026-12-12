import { REVIEW_PAY, reviewEarnings } from '@kiwiteach/shared';
import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { ChapterPicker } from '../question-bank/chapter-picker';
import { QuestionCard } from '../question-bank/question-card';
import { rupees } from './money';
import { ReviewForm } from './review-form';
import { ReviewHeader } from './review-ui';
import { useReviewChapters, useReviewQueue } from './use-review';

/** Reviews so far, what they have earned (₹500 per 300, pro rata), paid, and still due. */
export function Earnings({ count, paid }: { count: number; paid: number }) {
  const earned = reviewEarnings(count);
  const progress = count % REVIEW_PAY.reviews;
  return (
    <div className="grid gap-2 rounded-lg border border-amber-100 bg-amber-50/80 p-3 text-sm dark:border-amber-400/20 dark:bg-amber-400/10">
      <p>
        <strong className="font-semibold">{rupees(earned)}</strong>{' '}
        <span className="text-kiwi-muted">
          {t('review.earned', { count, rupees: REVIEW_PAY.rupees, per: REVIEW_PAY.reviews })}
        </span>
      </p>
      <p className="text-kiwi-muted">
        {t('review.paidDue', { paid: rupees(paid), due: rupees(Math.max(0, earned - paid)) })}
      </p>
      <div
        role="progressbar"
        aria-label={t('review.nextBatch', { progress, per: REVIEW_PAY.reviews })}
        aria-valuemin={0}
        aria-valuemax={REVIEW_PAY.reviews}
        aria-valuenow={progress}
        className="h-1.5 overflow-hidden rounded-full bg-kiwi-hover"
      >
        <div
          className="h-full rounded-full bg-brand-500"
          style={{ width: `${(progress / REVIEW_PAY.reviews) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function ReviewQueue() {
  const chapters = useReviewChapters();
  const [chapterId, setChapterId] = useState<string | null>(null);

  if (chapters.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (chapters.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('bank.loadFailed')}
          <Button onClick={() => chapters.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const data = chapters.data;
  const chapter = data.chapters.find((c) => c.id === chapterId) ?? null;
  const left = chapter ? chapter.questionCount - chapter.reviewedCount : 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <ReviewHeader title={t('reviewUi.queueTitle')} hint={t('reviewUi.queueHint')} />
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)]">
        <aside
          className={`grid content-start gap-4 border-kiwi-border border-b bg-kiwi-surface p-4 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto md:border-r md:border-b-0 md:grid ${chapter ? 'hidden' : ''}`}
        >
          <Earnings count={data.myReviewCount} paid={data.myPaidRupees} />
          <ChapterPicker
            bank={data}
            chapterId={chapterId}
            onPick={(c) => setChapterId(c.id)}
            count={(c) => c.questionCount - c.reviewedCount}
          />
        </aside>
        <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
          {chapter ? (
            <>
              <div className="grid gap-2">
                <QuietButton
                  className="justify-self-start md:hidden"
                  onClick={() => setChapterId(null)}
                >
                  {t('bank.allChapters')}
                </QuietButton>
                <h1 className="font-semibold text-xl tracking-tight">{chapter.name}</h1>
                <p className="text-kiwi-muted text-sm">{t('review.remaining', { count: left })}</p>
              </div>
              <ChapterQueue key={chapter.id} chapterId={chapter.id} left={left} />
            </>
          ) : (
            <p className="py-10 text-center font-semibold text-[11px] text-kiwi-faint uppercase tracking-wider">
              {t('review.pickChapter')}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** One question at a time; skipped ones come back when the reviewer starts over. */
function ChapterQueue({ chapterId, left }: { chapterId: string; left: number }) {
  const [cursor, setCursor] = useState<string | undefined>();
  const [handled, setHandled] = useState<ReadonlySet<string>>(new Set());
  const queue = useReviewQueue(chapterId, cursor);
  const current = queue.data?.questions.find((q) => !handled.has(q.id));
  const nextCursor = queue.data?.nextCursor ?? null;

  useEffect(() => {
    if (queue.data && !current && nextCursor) setCursor(nextCursor);
  }, [queue.data, current, nextCursor]);

  const handle = (id: string) => setHandled((prev) => new Set(prev).add(id));

  if (queue.isError) {
    return (
      <div className="grid justify-items-center gap-3 py-10 text-sm">
        {t('bank.loadFailed')}
        <Button onClick={() => queue.refetch()}>{t('common.retry')}</Button>
      </div>
    );
  }
  if (!queue.data || (!current && nextCursor)) {
    return <p className="py-10 text-center text-kiwi-muted text-sm">{t('common.loading')}</p>;
  }
  if (!current) {
    return left > 0 ? (
      <div className="grid justify-items-center gap-3 py-10 text-sm">
        <Button
          onClick={() => {
            setHandled(new Set());
            setCursor(undefined);
            void queue.refetch();
          }}
        >
          {t('review.startOver')}
        </Button>
      </div>
    ) : (
      <p className="py-10 text-center text-kiwi-muted text-sm">{t('review.done')}</p>
    );
  }
  return (
    <div className="grid gap-4">
      <QuestionCard question={current} number={1} />
      <ReviewForm
        key={current.id}
        question={current}
        onDone={() => handle(current.id)}
        onSkip={() => handle(current.id)}
      />
    </div>
  );
}
