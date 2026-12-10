import type React from 'react';

/** Small, consistent form controls for the free tools (16px inputs so phones do not zoom). */

const inputCls =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[16px] text-zinc-900 shadow-xs outline-hidden transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 sm:text-sm';

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-zinc-800">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function TextInput(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <Field id={props.id} label={props.label} hint={props.hint}>
      <input
        id={props.id}
        className={inputCls}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Field>
  );
}

export function NumberInput(props: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}) {
  return (
    <Field id={props.id} label={props.label} hint={props.hint}>
      <input
        id={props.id}
        type="number"
        inputMode="decimal"
        className={inputCls}
        value={Number.isFinite(props.value) ? props.value : ''}
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value === '') props.onChange(props.min ?? 0);
          else if (Number.isFinite(n))
            props.onChange(props.max !== undefined ? Math.min(props.max, n) : n);
        }}
      />
    </Field>
  );
}

export function TextArea(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <Field id={props.id} label={props.label} hint={props.hint}>
      <textarea
        id={props.id}
        rows={props.rows ?? 4}
        className={`${inputCls} font-[inherit]`}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Field>
  );
}

export function Select<T extends string>(props: {
  id: string;
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<[T, string]>;
  hint?: string;
}) {
  return (
    <Field id={props.id} label={props.label} hint={props.hint}>
      <select
        id={props.id}
        className={inputCls}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
      >
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Check(props: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      htmlFor={props.id}
      className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800"
    >
      <input
        id={props.id}
        type="checkbox"
        className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      {props.label}
    </label>
  );
}

export function Group({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <fieldset className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-zinc-900">{title}</legend>
        {action}
      </div>
      <div className="grid gap-3">{children}</div>
    </fieldset>
  );
}

export function SmallButton({
  onClick,
  children,
  tone = 'plain',
  ariaLabel,
}: {
  onClick: () => void;
  children: React.ReactNode;
  tone?: 'plain' | 'danger' | 'primary';
  ariaLabel?: string;
}) {
  const cls =
    tone === 'danger'
      ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
      : tone === 'primary'
        ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'
        : 'border-zinc-300 text-zinc-700 hover:bg-zinc-50';
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${cls}`}
    >
      {children}
    </button>
  );
}

export const grid2 = 'grid grid-cols-1 gap-3 sm:grid-cols-2';
export const grid3 = 'grid grid-cols-1 gap-3 sm:grid-cols-3';
