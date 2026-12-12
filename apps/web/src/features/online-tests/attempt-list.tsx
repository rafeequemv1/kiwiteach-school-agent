import type { AttemptStatus } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { when } from './when';

/** Every attempt at a test that allows retakes, newest first, each with its own review. */
export function AttemptList({
  attempts,
  maxAttempts,
  onReview,
}: {
  attempts: AttemptStatus[];
  maxAttempts: number;
  onReview: (attempt: number) => void;
}) {
  if (maxAttempts <= 1 || attempts.length === 0) return null;
  const best = Math.max(...attempts.map((a) => a.result?.score ?? Number.NEGATIVE_INFINITY));
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold text-sm">
        {t('take.attempts', { used: attempts.length, max: maxAttempts })}
      </h2>
      <ul className="divide-y divide-kiwi-border rounded-xl border border-kiwi-border bg-kiwi-surface">
        {attempts.map((a) => (
          <li key={a.attemptNo} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
            <span className="font-medium">{t('exams.attemptN', { n: a.attemptNo })}</span>
            <span className="text-kiwi-muted">{when(a.startedAt)}</span>
            <span className="ml-auto tabular-nums">
              {a.result ? `${a.result.score}/${a.result.maxScore}` : t('take.grading')}
            </span>
            {a.result && a.result.score === best && (
              <span className="rounded-full bg-brand-500/10 px-2 py-0.5 font-medium text-brand-700 text-xs dark:text-brand-300">
                {t('take.best')}
              </span>
            )}
            {a.result && (
              <QuietButton onClick={() => onReview(a.attemptNo)}>{t('take.review')}</QuietButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
