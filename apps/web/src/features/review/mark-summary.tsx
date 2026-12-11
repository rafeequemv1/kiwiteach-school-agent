import { REVIEW_FLAGS, type ReviewMark } from '@kiwiteach/shared';
import { t } from '../../i18n';

export const STATUS_TONE = {
  open: 'text-kiwi-muted',
  approved: 'text-emerald-700 dark:text-emerald-400',
  dismissed: 'text-rose-700 dark:text-rose-300',
} as const;

/** A review in one line: stars, difficulty, problems (or "looks good") and notes. */
export function MarkSummary({ mark }: { mark: ReviewMark }) {
  const flags = REVIEW_FLAGS.filter((f) => mark.flags[f]);
  return (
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
  );
}
