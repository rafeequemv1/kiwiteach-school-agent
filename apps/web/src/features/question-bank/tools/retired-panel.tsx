import { t } from '../../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../../ui';
import { LIGHT_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { QuestionCard } from '../question-card';
import { useRestore, useRetired } from './use-content';

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** Retired questions of a collection, newest first, to restore. */
export function RetiredPanel({ kbId }: { kbId: string }) {
  const retired = useRetired(kbId);
  const restore = useRestore();
  if (retired.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (retired.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => retired.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const questions = retired.data.pages.flatMap((p) => p.questions);
  return (
    <div className="grid gap-4">
      <p className="text-kiwi-muted text-sm">
        {t('content.retired.count', { count: retired.data.pages[0]?.total ?? 0 })}
      </p>
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          question={q}
          number={i + 1}
          footer={
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-kiwi-muted">
                {t('content.retired.when', {
                  chapter: q.chapterName ?? '—',
                  day: day(q.retiredAt),
                  reason: t(`content.reason.${q.reason ?? 'other'}`),
                })}
              </span>
              <button
                type="button"
                className={`${LIGHT_BUTTON} ml-auto`}
                disabled={restore.isPending}
                onClick={() => restore.mutate([q.id])}
              >
                {t('content.restore')}
              </button>
            </div>
          }
        />
      ))}
      {restore.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(restore.error)}
        </p>
      )}
      {retired.hasNextPage && (
        <QuietButton
          className="justify-self-center"
          disabled={retired.isFetchingNextPage}
          onClick={() => retired.fetchNextPage()}
        >
          {t('content.more')}
        </QuietButton>
      )}
    </div>
  );
}
