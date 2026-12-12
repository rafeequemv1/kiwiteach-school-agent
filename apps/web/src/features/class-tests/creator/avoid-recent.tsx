import { t } from '../../../i18n';
import { BOX } from './chapter-row';

const DEFAULT_DAYS = 90;

/**
 * "Avoid questions used in the last N days": picked questions skip what the
 * school used in a test, exam or paper that recently. Questions picked by hand
 * are kept. Unused questions are always preferred.
 */
export function AvoidRecent({
  days,
  onChange,
}: {
  days: number | null;
  onChange: (days: number | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={days !== null}
          onChange={(e) => onChange(e.target.checked ? DEFAULT_DAYS : null)}
        />
        {t('usage.avoidRecent')}
      </label>
      <input
        type="number"
        min={1}
        max={3650}
        aria-label={t('usage.days')}
        disabled={days === null}
        value={days ?? DEFAULT_DAYS}
        onChange={(e) => {
          const n = Math.round(Number(e.target.value));
          if (n >= 1 && n <= 3650) onChange(n);
        }}
        className={`${BOX} w-20 text-kiwi-text`}
      />
      <span className="text-kiwi-muted">{t('usage.days')}</span>
    </div>
  );
}
