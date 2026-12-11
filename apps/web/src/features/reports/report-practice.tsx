import type { PracticeReport } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { when } from '../online-tests/when';

/** The student's own practice from the question bank: totals and the latest sets. */
export function ReportPractice({ practice }: { practice: PracticeReport | null }) {
  if (!practice) return null;
  const attempted = practice.correct + practice.wrong;
  return (
    <section className="grid gap-2 break-inside-avoid">
      <h2 className="font-semibold">{t('card.practice')}</h2>
      {practice.sets === 0 ? (
        <p className="text-kiwi-muted text-sm">{t('card.noPractice')}</p>
      ) : (
        <>
          <p className="text-sm">
            {t('card.practiceLine', {
              sets: practice.sets,
              questions: practice.questions,
              correct: practice.correct,
              accuracy: attempted ? Math.round((practice.correct / attempted) * 100) : 0,
            })}
          </p>
          <ul className="divide-y divide-kiwi-border rounded-xl border border-kiwi-border bg-kiwi-surface text-sm">
            {practice.recent.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                <span className="text-kiwi-muted text-xs">{when(p.createdAt)}</span>
                <span className="tabular-nums">
                  {p.correct ?? 0}/{p.questionCount}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
