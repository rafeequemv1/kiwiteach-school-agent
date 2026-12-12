import { STUDENT_BATCHES } from '@kiwiteach/shared';
import { t } from '../../../i18n';

export type BatchFilter = 'all' | (typeof STUDENT_BATCHES)[number];
const OPTIONS: BatchFilter[] = ['all', ...STUDENT_BATCHES];

/**
 * Repeaters (NEET) or regular +1/+2 batch questions only (the old
 * QuestionBankBatchFilterControl). Applies to picked questions and to the
 * hand-picking browser.
 */
export function BatchFilterControl({
  value,
  onChange,
}: {
  value: BatchFilter;
  onChange: (next: BatchFilter) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2 text-sm" title={t('batch.hint')}>
      <legend className="float-left mr-2 text-kiwi-muted">{t('batch.label')}</legend>
      <div className="inline-flex rounded-lg border border-kiwi-border bg-kiwi-surface-muted p-0.5">
        {OPTIONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`rounded-md px-2.5 py-1 font-semibold text-xs ${
              value === id ? 'bg-kiwi-surface shadow-sm' : 'text-kiwi-muted hover:text-kiwi-text'
            }`}
          >
            {t(`batch.${id}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
