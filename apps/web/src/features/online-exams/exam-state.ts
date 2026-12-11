import type { ExamSummary } from '@kiwiteach/shared';

export type ExamState = 'upcoming' | 'live' | 'closed';

export function examState(
  exam: Pick<ExamSummary, 'opensAt' | 'closesAt'>,
  now = Date.now() / 1000,
) {
  return (now < exam.opensAt ? 'upcoming' : now < exam.closesAt ? 'live' : 'closed') as ExamState;
}

export const STATE_TONE: Record<ExamState, string> = {
  upcoming: 'bg-kiwi-hover text-kiwi-muted',
  live: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  closed: 'bg-kiwi-hover text-kiwi-muted',
};
