import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { t } from '../../i18n';

/** The old directory's centred dialog over a dimmed page; Escape or the X closes it. */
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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-900/40 p-3 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`relative my-4 w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl bg-kiwi-surface shadow-xl`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('ws.students.close')}
          className="absolute top-3 right-3 rounded-lg p-2 text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-text"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        {children}
      </div>
    </div>
  );
}
