import type { ReactNode } from 'react';

/** A small modal asking to confirm submitting or leaving the test. */
export function ExamConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Keep working',
  tone = 'primary',
  onConfirm,
  onCancel,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-140 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={cancelLabel}
        className="absolute inset-0 animate-fade-in bg-zinc-950/40"
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exam-confirm-title"
        className="relative w-full max-w-sm animate-fade-in rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
      >
        <h2 id="exam-confirm-title" className="text-base font-semibold text-zinc-900">
          {title}
        </h2>
        {children ? <div className="mt-3 text-sm text-zinc-600">{children}</div> : null}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            // biome-ignore lint/a11y/noAutofocus: the dialog's main action takes focus when it opens
            autoFocus
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
              tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-zinc-900 hover:bg-zinc-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Counts shown in the submit dialog and the palette. */
export function ExamCountList({
  items,
}: {
  items: Array<{ label: string; count: number; swatch: string }>;
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2 text-[13px] text-zinc-600">
          <span className={`size-3 shrink-0 ${item.swatch}`} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <span className="font-semibold tabular-nums text-zinc-900">{item.count}</span>
        </li>
      ))}
    </ul>
  );
}
