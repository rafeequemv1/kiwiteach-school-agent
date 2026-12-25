import type { ExamScore } from '@kiwiteach/shared';
import { t } from '../../i18n';

/** A released result: the score large, then right, wrong and blank. */
export function ScoreCard({ result }: { result: ExamScore }) {
  const pct = result.maxScore > 0 ? Math.max(0, result.score / result.maxScore) : 0;
  return (
    <div className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-5">
      <p className="font-semibold text-2xl tracking-tight">
        {t('take.score', { score: result.score, max: result.maxScore })}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-kiwi-hover" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct * 100}%` }} />
      </div>
      <p className="text-kiwi-muted text-sm">
        {t(result.partial ? 'take.breakdownPartial' : 'take.breakdown', {
          partial: result.partial ?? 0,
          right: result.correct,
          wrong: result.wrong,
          blank: result.unattempted,
        })}
      </p>
    </div>
  );
}
