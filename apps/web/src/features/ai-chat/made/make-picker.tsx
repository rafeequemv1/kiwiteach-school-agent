import type { AnswerFormat } from '@kiwiteach/shared';
import { ClipboardList, Shapes } from 'lucide-react';
import { t } from '../../../i18n';

const FORMATS: AnswerFormat[] = ['answer', 'slides', 'mindmap'];

/** Chooses what the next answer is: plain text, a slide deck or a mind map. */
export function MakePicker({
  format,
  onFormat,
}: {
  format: AnswerFormat;
  onFormat: (format: AnswerFormat) => void;
}) {
  return (
    <label className="inline-flex min-w-0 items-center gap-1 rounded-full border border-kiwi-border py-0.5 pr-1 pl-2.5 text-kiwi-text-2 text-xs focus-within:border-brand-500">
      <Shapes aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="sr-only">{t('chat.make')}</span>
      <select
        value={format}
        onChange={(e) => onFormat(e.target.value as AnswerFormat)}
        className="min-w-0 bg-transparent py-0.5 outline-none"
      >
        {FORMATS.map((f) => (
          <option key={f} value={f}>
            {t(`chat.make.${f}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Opens the panel that makes a class test from the chat's chapter. */
export function PaperButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="inline-flex items-center gap-1 rounded-full border border-kiwi-border px-2.5 py-1 text-kiwi-text-2 text-xs hover:bg-kiwi-hover"
    >
      <ClipboardList aria-hidden="true" className="size-3.5" />
      {t('made.paper')}
    </button>
  );
}
