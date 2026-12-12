import { useState } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { DraftCard } from './draft-card';
import { ERROR, MUTED } from './ui';
import { useDraftActions, useDrafts } from './use-knowledge';

/**
 * AI drafts waiting for an operator: approve (into the bank's review queue),
 * edit, regenerate or discard, one at a time or the selected ones together.
 */
export function DraftsPanel({
  kbId,
  chapterId,
  jobId,
  onClearJob,
}: {
  kbId: string;
  chapterId?: string;
  jobId?: string;
  onClearJob?: () => void;
}) {
  const drafts = useDrafts(kbId, { chapterId, jobId });
  const { bulk } = useDraftActions();
  const [selected, setSelected] = useState<string[]>([]);
  const list = drafts.data?.drafts ?? [];
  const ids = selected.filter((id) => list.some((d) => d.id === id));
  const run = (action: 'approve' | 'discard') =>
    bulk.mutate({ ids: ids.slice(0, 50), action }, { onSuccess: () => setSelected([]) });

  return (
    <div className="grid gap-3">
      <p className={MUTED}>{t('drafts.about')}</p>
      <div className="flex flex-wrap items-center gap-2">
        {drafts.data && (
          <span className={MUTED}>{t('drafts.count', { count: drafts.data.total })}</span>
        )}
        {jobId && onClearJob && (
          <button type="button" className={LIGHT_BUTTON} onClick={onClearJob}>
            {t('drafts.allJobs')}
          </button>
        )}
        <span className="flex-1" />
        <button
          type="button"
          className={LIGHT_BUTTON}
          onClick={() => setSelected(ids.length === list.length ? [] : list.map((d) => d.id))}
          disabled={list.length === 0}
        >
          {t(
            ids.length === list.length && list.length > 0
              ? 'drafts.selectNone'
              : 'drafts.selectAll',
          )}
        </button>
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={ids.length === 0 || bulk.isPending}
          onClick={() => run('approve')}
        >
          {t('drafts.approveSelected', { count: ids.length })}
        </button>
        <button
          type="button"
          className={`${LIGHT_BUTTON} text-rose-600`}
          disabled={ids.length === 0 || bulk.isPending}
          onClick={() => {
            if (window.confirm(t('drafts.confirmDiscard', { count: ids.length }))) run('discard');
          }}
        >
          {t('drafts.discardSelected', { count: ids.length })}
        </button>
      </div>
      {bulk.data && (
        <p className={MUTED}>
          {t('drafts.bulkResult', {
            approved: bulk.data.approved,
            discarded: bulk.data.discarded,
            skipped: bulk.data.skipped,
          })}
        </p>
      )}
      {bulk.error && <p className={ERROR}>{failureText(bulk.error)}</p>}
      {drafts.isPending && <p className={MUTED}>{t('common.loading')}</p>}
      {drafts.isError && <p className={ERROR}>{failureText(drafts.error)}</p>}
      {drafts.data && list.length === 0 && <p className={MUTED}>{t('drafts.none')}</p>}
      <ul className="grid gap-3">
        {list.map((d) => (
          <DraftCard
            key={d.id}
            draft={d}
            selected={ids.includes(d.id)}
            onSelect={(on) =>
              setSelected((old) => (on ? [...old, d.id] : old.filter((x) => x !== d.id)))
            }
          />
        ))}
      </ul>
    </div>
  );
}
