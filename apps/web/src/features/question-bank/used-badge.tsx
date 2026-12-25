import { useState } from 'react';
import { t } from '../../i18n';
import { useQuestionUses } from './use-usage';
import { UsesTable } from './uses-table';

/** "Used 2×" on a question; pressing it lists the tests, classes and dates. */
export function UsedBadge({
  schoolId,
  questionId,
  count,
}: {
  schoolId: string;
  questionId: string;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const uses = useQuestionUses(schoolId, questionId, open);
  return (
    <div className="grid gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="justify-self-start rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
      >
        {t('usage.usedTimes', { count })}
      </button>
      {open &&
        (uses.data ? (
          <UsesTable uses={uses.data.uses} counts={false} />
        ) : (
          <p className="text-[12px] text-kiwi-muted">
            {t(uses.isError ? 'usage.loadFailed' : 'common.loading')}
          </p>
        ))}
    </div>
  );
}
