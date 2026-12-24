import {
  FLAG_NOTE_MAX,
  FLAG_REASON_TEXT,
  FLAG_REASONS,
  type FlagReason,
} from '@kiwiteach/shared/question-flags';
import { Flag } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { kiwiApi } from '@/lib/kiwiApi';

const FIELD =
  'w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-500';

/** Questions in the store have UUIDs; a demo's made-up ones cannot be flagged. */
const STORED = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

/** A small flag on a question: what is wrong with it, and a note, for KiwiTeach to check. */
export function FlagQuestion({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [reason, setReason] = useState<FlagReason | ''>('');
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  if (!STORED.test(questionId)) return null;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setState('sending');
    setError('');
    try {
      await kiwiApi('/api/question-flags', {
        method: 'POST',
        body: JSON.stringify({ questionId, reason, note }),
      });
      setState('sent');
      setOpen(false);
    } catch (err) {
      setState('idle');
      setError(err instanceof Error ? err.message : 'Your flag was not sent. Try again.');
    }
  }

  const sent = state === 'sent';
  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={sent ? 'Question flagged' : 'Flag a problem with this question'}
        title="Flag a problem with this question"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium hover:bg-zinc-50 ${
          sent ? 'text-rose-600' : 'text-zinc-500'
        }`}
      >
        <Flag size={14} aria-hidden fill={sent ? 'currentColor' : 'none'} />
        <span className="hidden sm:inline">{sent ? 'Flagged' : 'Flag'}</span>
      </button>
      {open ? (
        <form
          onSubmit={send}
          aria-label="Flag a problem with this question"
          className="absolute right-0 top-full z-30 mt-1 grid w-64 gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg"
        >
          <select
            required
            aria-label="What is wrong?"
            value={reason}
            onChange={(e) => setReason(e.target.value as FlagReason)}
            className={FIELD}
          >
            <option value="" disabled>
              What is wrong?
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
            aria-label="Add a note (optional)"
            placeholder="Add a note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${FIELD} resize-none`}
          />
          {error ? (
            <p role="alert" className="text-xs text-rose-700">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={!reason || state === 'sending'}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {state === 'sending' ? 'Sending…' : 'Send flag'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
