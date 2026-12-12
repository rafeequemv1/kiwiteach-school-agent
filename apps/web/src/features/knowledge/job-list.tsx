import type { GenJob } from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { MUTED } from './ui';
import { useCancelJob, useGenJobs } from './use-knowledge';

/**
 * Recent generation jobs with their progress, polled while one runs. With
 * `chapterIds`, only jobs that cover those chapters.
 */
export function JobList({
  kbId,
  chapterIds,
  onReview,
}: {
  kbId: string;
  chapterIds?: string[];
  onReview?: (jobId: string) => void;
}) {
  const jobs = useGenJobs(kbId);
  const client = useQueryClient();
  // New drafts show as each chunk lands.
  const written = (jobs.data?.jobs ?? []).map((j) => `${j.id}:${j.produced}:${j.status}`).join();
  useEffect(() => {
    if (written) void client.invalidateQueries({ queryKey: ['kb-drafts'] });
  }, [written, client]);
  const list = (jobs.data?.jobs ?? []).filter(
    (j) => !chapterIds || j.items.some((i) => chapterIds.includes(i.chapterId)),
  );
  if (list.length === 0) return null;
  return (
    <section className="grid gap-2" aria-label={t('gen.jobs')}>
      <h3 className="font-medium text-sm">{t('gen.jobs')}</h3>
      <ul className="grid gap-2">
        {list.slice(0, 8).map((j) => (
          <JobRow key={j.id} job={j} onReview={onReview} />
        ))}
      </ul>
    </section>
  );
}

function JobRow({ job, onReview }: { job: GenJob; onReview?: (jobId: string) => void }) {
  const cancel = useCancelJob();
  const pct = job.planned ? Math.round((job.attempted / job.planned) * 100) : 100;
  const failed = job.items.filter((i) => i.status === 'failed');
  return (
    <li className="grid gap-1.5 rounded-lg border border-kiwi-border p-2.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t(`gen.status.${job.status}`)}</span>
        <span className={MUTED}>
          {t('gen.progress', {
            produced: job.produced,
            planned: job.planned,
            chapters: job.items.length,
          })}
        </span>
        <span className="flex-1" />
        {job.status === 'running' && (
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(job.id)}
          >
            {t('gen.cancel')}
          </button>
        )}
        {onReview && job.produced > 0 && (
          <button type="button" className={LIGHT_BUTTON} onClick={() => onReview(job.id)}>
            {t('gen.review')}
          </button>
        )}
      </div>
      <progress className="h-1.5 w-full" max={100} value={pct} aria-label={t('gen.jobs')} />
      {job.items.length > 1 && (
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {job.items.map((i) => (
            <li
              key={i.id}
              title={i.error ?? undefined}
              className="rounded-md bg-kiwi-surface-muted px-1.5 py-0.5"
            >
              {i.chapterName ?? '—'}: {i.produced}/{i.planned} · {t(`gen.item.${i.status}`)}
            </li>
          ))}
        </ul>
      )}
      {failed.map((i) =>
        i.error ? (
          <p key={i.id} className="text-kiwi-danger text-xs">
            {i.chapterName}: {i.error}
          </p>
        ) : null,
      )}
    </li>
  );
}
