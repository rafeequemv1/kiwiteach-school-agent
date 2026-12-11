import { MAX_EXAM_ATTEMPTS } from '@kiwiteach/shared';
import { t } from '../../i18n';

/** Retakes and integrity rules for a new online exam, as in the old scheduler's rule toggles. */

export interface Rules {
  maxAttempts: number;
  requireFullscreen: boolean;
  violationLimit: number | null;
}

export const DEFAULT_RULES: Rules = {
  maxAttempts: 1,
  requireFullscreen: false,
  violationLimit: null,
};

const NUMBER =
  'h-9 w-20 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2 text-sm tabular-nums';

function Toggle({
  label,
  hint,
  checked,
  onChange,
  children,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-brand-600"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="grid gap-0.5">
          <span className="font-medium">{label}</span>
          <span className="text-kiwi-muted text-xs">{hint}</span>
        </span>
      </label>
      {checked && children}
    </div>
  );
}

export function ExamRulesFields({
  value,
  onChange,
}: {
  value: Rules;
  onChange: (r: Rules) => void;
}) {
  const set = (patch: Partial<Rules>) => onChange({ ...value, ...patch });
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-medium text-sm">{t('exams.rules')}</legend>
      <Toggle
        label={t('exams.retakes')}
        hint={t('exams.retakesHint')}
        checked={value.maxAttempts > 1}
        onChange={(on) => set({ maxAttempts: on ? 2 : 1 })}
      >
        <label className="flex items-center gap-2 pl-7 text-sm">
          {t('exams.maxAttempts')}
          <input
            type="number"
            className={NUMBER}
            min={2}
            max={MAX_EXAM_ATTEMPTS}
            value={value.maxAttempts}
            onChange={(e) => set({ maxAttempts: Number(e.target.value) })}
          />
        </label>
      </Toggle>
      <Toggle
        label={t('exams.fullscreen')}
        hint={t('exams.fullscreenHint')}
        checked={value.requireFullscreen}
        onChange={(on) => set({ requireFullscreen: on })}
      />
      <Toggle
        label={t('exams.autoSubmit')}
        hint={t('exams.autoSubmitHint')}
        checked={value.violationLimit !== null}
        onChange={(on) => set({ violationLimit: on ? 5 : null })}
      >
        <label className="flex items-center gap-2 pl-7 text-sm">
          {t('exams.violationLimit')}
          <input
            type="number"
            className={NUMBER}
            min={1}
            max={50}
            value={value.violationLimit ?? 5}
            onChange={(e) => set({ violationLimit: Number(e.target.value) })}
          />
        </label>
      </Toggle>
    </fieldset>
  );
}
