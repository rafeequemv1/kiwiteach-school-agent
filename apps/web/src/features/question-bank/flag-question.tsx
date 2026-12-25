import {
  FLAG_NOTE_MAX,
  FLAG_REASON_TEXT,
  FLAG_REASONS,
  type FlagReason,
  routes,
} from '@kiwiteach/shared';
import { useMutation } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';

const FIELD =
  'w-full rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-1.5 text-kiwi-text text-sm outline-none focus:border-kiwi-border-strong';

/** A small flag on a question: what is wrong with it, and a note. KiwiTeach reads them in Admin > Flags. */
export function FlagQuestion({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative ml-auto print:hidden">
      <button
        type="button"
        aria-expanded={open}
        title={t('flag.title')}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] hover:bg-kiwi-hover ${
          sent ? 'text-rose-600 dark:text-rose-400' : 'text-kiwi-muted'
        }`}
      >
        <Flag aria-hidden="true" className="size-3.5" fill={sent ? 'currentColor' : 'none'} />
        {t(sent ? 'flag.sent' : 'flag.button')}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-30 mt-1 w-64 rounded-xl border border-kiwi-border bg-kiwi-elevated p-3 shadow-lg">
          <FlagForm
            questionId={questionId}
            onSent={() => {
              setSent(true);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** What is wrong and a note, sent to KiwiTeach. */
export function FlagForm({ questionId, onSent }: { questionId: string; onSent: () => void }) {
  const [reason, setReason] = useState<FlagReason | ''>('');
  const [note, setNote] = useState('');
  const send = useMutation({
    mutationFn: (body: { questionId: string; reason: FlagReason; note: string }) =>
      api(routes.flagQuestion, { body }),
    onSuccess: onSent,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (reason) send.mutate({ questionId, reason, note });
  }

  return (
    <form onSubmit={submit} aria-label={t('flag.title')} className="grid gap-2">
      <select
        required
        aria-label={t('flag.reason')}
        value={reason}
        onChange={(e) => setReason(e.target.value as FlagReason)}
        className={FIELD}
      >
        <option value="" disabled>
          {t('flag.reason')}
        </option>
        {FLAG_REASONS.map((r) => (
          <option key={r} value={r}>
            {FLAG_REASON_TEXT[r]}
          </option>
        ))}
      </select>
      <textarea
        rows={2}
        maxLength={FLAG_NOTE_MAX}
        aria-label={t('flag.note')}
        placeholder={t('flag.note')}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className={`${FIELD} resize-none`}
      />
      {send.error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(send.error)}
        </p>
      )}
      <button
        type="submit"
        disabled={!reason || send.isPending}
        className="rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-white text-xs hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
      >
        {t(send.isPending ? 'flag.sending' : 'flag.send')}
      </button>
    </form>
  );
}
