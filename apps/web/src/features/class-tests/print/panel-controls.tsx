import { Minus, Plus } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { t } from '../../../i18n';

/** The old layout panel's controls: grey boxes with small capital labels. */

const BOX =
  'flex items-center justify-between gap-2 rounded-md border border-kiwi-border bg-kiwi-surface-muted px-3 py-2';
const LABEL = 'font-medium text-[10px] text-kiwi-muted uppercase tracking-wider';

export function PanelGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold text-[10px] text-kiwi-faint uppercase tracking-widest">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function NumberControl({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  const round = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(2))));
  return (
    <div className={BOX}>
      <span className={LABEL}>{label}</span>
      <span className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={t('paper.less', { label })}
          disabled={value <= min}
          onClick={() => onChange(round(value - step))}
          className="flex size-6 items-center justify-center rounded-md text-kiwi-muted hover:bg-kiwi-hover disabled:opacity-40"
        >
          <Minus aria-hidden="true" className="size-3" />
        </button>
        <output className="w-12 text-center font-semibold text-xs tabular-nums">
          {value}
          {unit}
        </output>
        <button
          type="button"
          aria-label={t('paper.more', { label })}
          disabled={value >= max}
          onClick={() => onChange(round(value + step))}
          className="flex size-6 items-center justify-center rounded-md text-kiwi-muted hover:bg-kiwi-hover disabled:opacity-40"
        >
          <Plus aria-hidden="true" className="size-3" />
        </button>
      </span>
    </div>
  );
}

export function SelectControl<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  const id = useId();
  return (
    <div className={BOX}>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as V)}
        className="min-w-0 max-w-[60%] rounded-md border border-kiwi-input-border bg-kiwi-input px-2 py-1 text-xs"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ToggleControl({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={`${BOX} cursor-pointer`}>
      <span className="text-kiwi-text text-xs">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function TextControl({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className={`${LABEL} ml-1`}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-kiwi-input-border bg-kiwi-input px-3 py-1.5 text-xs"
      />
    </div>
  );
}
