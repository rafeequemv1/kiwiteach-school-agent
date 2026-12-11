import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';

/**
 * The old directory's centred dialog over a dimmed page; Escape or the X
 * closes it. The X comes after the content so the first field takes focus.
 */
export function Modal({
  label,
  wide = false,
  onClose,
  children,
}: {
  label: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      onClose={onClose}
      label={label}
      backdrop="backdrop:bg-zinc-900/40 backdrop:backdrop-blur-[2px]"
      className="items-start justify-center p-3 sm:items-center sm:p-4"
    >
      <div
        className={`relative my-4 w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl bg-kiwi-surface shadow-xl`}
      >
        {children}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('ws.students.close')}
          className="absolute top-3 right-3 rounded-lg p-2 text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-text"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    </Dialog>
  );
}
