import type { ExamResultsResponse } from '@kiwiteach/shared';
import type * as z from 'zod';
import { t } from '../../i18n';

type NotStartedList = z.infer<typeof ExamResultsResponse>['notStarted'];

/** Students in the test's classes who have not started it. */
export function NotStarted({ students }: { students: NotStartedList }) {
  if (students.length === 0) return null;
  return (
    <section className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-semibold">
          {t('exams.notStarted')} ({students.length})
        </h2>
        <span className="text-kiwi-muted text-sm">{t('exams.notStartedHint')}</span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {students.map((s, i) => (
          <li
            key={i}
            className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1.5 text-sm"
          >
            {s.rollNumber && (
              <span className="mr-1.5 text-kiwi-muted tabular-nums">{s.rollNumber}</span>
            )}
            {s.name}
            {!s.joined && (
              <span className="ml-1.5 text-kiwi-muted text-xs">({t('exams.noAccount')})</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
