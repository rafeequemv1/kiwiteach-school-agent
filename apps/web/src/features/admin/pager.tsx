import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '../../i18n';
import { ICON_BUTTON } from './admin-kit';

/** "1 to 50 of 120", with buttons for the pages before and after. */
export function Pager({
  offset,
  shown,
  total,
  size,
  onOffset,
}: {
  offset: number;
  shown: number;
  total: number;
  size: number;
  onOffset: (offset: number) => void;
}) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-medium text-kiwi-muted uppercase tracking-wide">
        {t('people.range', { from: offset + 1, to: offset + shown, total })}
      </span>
      <span className="flex gap-1">
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('people.previous')}
          disabled={offset === 0}
          onClick={() => onOffset(Math.max(0, offset - size))}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('people.next')}
          disabled={offset + shown >= total}
          onClick={() => onOffset(offset + size)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </span>
    </div>
  );
}

export const dateTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
