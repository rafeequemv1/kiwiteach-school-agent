import { History } from 'lucide-react';
import { t } from '../../i18n';
import { when } from '../online-tests/when';
import { usePracticeHistory } from './use-practice';

/** Past practice sets, newest first: score when submitted, else Continue. */
export function PracticeHistory({
  schoolId,
  onOpen,
}: {
  schoolId: string;
  onOpen: (practiceId: string) => void;
}) {
  const history = usePracticeHistory(schoolId);
  const sessions = history.data?.sessions ?? [];
  if (sessions.length === 0) return null;
  return (
    <section className="grid min-w-0 gap-3">
      <h2 className="flex items-center gap-2 font-semibold">
        <History aria-hidden="true" className="size-4" />
        {t('practice.history')}
      </h2>
      <ul className="grid divide-y divide-kiwi-border rounded-2xl border border-kiwi-border bg-kiwi-surface">
        {sessions.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onOpen(s.id)}
              className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-kiwi-hover"
            >
              <span className="min-w-0 flex-1 truncate font-medium">{s.title}</span>
              <span className="text-kiwi-muted text-xs">
                {[s.difficulty ?? t('practice.anyDifficulty'), when(s.createdAt)].join(' · ')}
              </span>
              <span className="text-sm tabular-nums">
                {s.status === 'submitted'
                  ? t('practice.scoreRow', { correct: s.correct ?? 0, total: s.questionCount })
                  : t('practice.continue')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
