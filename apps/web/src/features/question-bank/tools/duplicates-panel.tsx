import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { Button, CenteredMessage } from '../../../ui';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../../workspace';
import { failureText } from '../../review/errors';
import { QuestionCard } from '../question-card';
import { useDuplicates, useIndexHashes, useRetire } from './use-content';

type Group = ResponseOf<typeof routes.duplicateQuestions>['groups'][number];

/** Likely duplicates in a collection (same normalised stem), to merge or retire. */
export function DuplicatesPanel({ kbId }: { kbId: string }) {
  const duplicates = useDuplicates(kbId);
  const index = useIndexHashes(kbId);
  const [left, setLeft] = useState<number | null>(null);

  if (duplicates.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (duplicates.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => duplicates.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const { groups, unindexed } = duplicates.data;
  return (
    <div className="grid gap-4">
      {unindexed > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <span>
            {t('content.dupes.unindexed', {
              count: index.isPending ? (left ?? unindexed) : unindexed,
            })}
          </span>
          <button
            type="button"
            className={DARK_BUTTON}
            disabled={index.isPending}
            onClick={() => index.mutate(setLeft)}
          >
            {index.isPending ? t('content.dupes.indexing') : t('content.dupes.index')}
          </button>
          {index.error && <span className="text-rose-600">{failureText(index.error)}</span>}
        </div>
      )}
      <p className="text-kiwi-muted text-sm">
        {t('content.dupes.count', { count: groups.length })}
      </p>
      {groups.map((g) => (
        <DuplicateGroup key={g.hash} group={g} />
      ))}
    </div>
  );
}

function DuplicateGroup({ group }: { group: Group }) {
  const retire = useRetire();
  const ids = group.questions.map((q) => q.id);
  return (
    <Panel
      title={
        group.sameOptions ? t('content.dupes.sameOptions') : t('content.dupes.differentOptions')
      }
    >
      <div className="grid gap-4 p-3">
        {group.questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            question={q}
            number={i + 1}
            footer={
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-kiwi-muted">
                  {q.chapterName} ·{' '}
                  {q.reviewed ? t('content.dupes.reviewed') : t('content.dupes.unreviewed')}
                </span>
                <button
                  type="button"
                  className={`${DARK_BUTTON} ml-auto`}
                  disabled={retire.isPending}
                  onClick={() =>
                    retire.mutate({
                      questionIds: ids.filter((id) => id !== q.id),
                      reason: 'duplicate',
                      duplicateOf: q.id,
                    })
                  }
                >
                  {t('content.dupes.keep')}
                </button>
                <button
                  type="button"
                  className={LIGHT_BUTTON}
                  disabled={retire.isPending}
                  onClick={() => retire.mutate({ questionIds: [q.id], reason: 'duplicate' })}
                >
                  {t('content.retire')}
                </button>
              </div>
            }
          />
        ))}
        {retire.error && (
          <p role="alert" className="text-rose-600 text-sm">
            {failureText(retire.error)}
          </p>
        )}
      </div>
    </Panel>
  );
}
