import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FOCUSABLE } from '../../../dialog';
import { useDismiss } from '../../../use-menu';

/**
 * A small panel under a button (the old paper's replace and display menus).
 * It is drawn on <body>, so a paper sheet never cuts it off.
 */
export function Popover({
  label,
  trigger,
  className,
  width = 208,
  disabled = false,
  onOpenChange,
  children,
}: {
  label: string;
  trigger: ReactNode;
  className: string;
  width?: number;
  disabled?: boolean;
  onOpenChange?: ((open: boolean) => void) | undefined;
  children: (close: () => void) => ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const set = (next: typeof pos) => {
    setPos(next);
    onOpenChange?.(next !== null);
  };
  const close = () => {
    button.current?.focus({ preventScroll: true });
    set(null);
  };
  useDismiss(open, [panel, button], () => set(null), { onEscape: false });
  useLayoutEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
  }, [open]);
  // The button moves away when the paper scrolls or the window changes size.
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) set(null);
    };
    window.addEventListener('scroll', away, true);
    window.addEventListener('resize', away);
    return () => {
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', away);
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        ref={button}
        disabled={disabled}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => {
          if (open) return set(null);
          const r = e.currentTarget.getBoundingClientRect();
          const up = window.innerHeight - r.bottom < 260 && r.top > window.innerHeight - r.bottom;
          const left = Math.min(r.right - width, window.innerWidth - width - 8);
          set({ top: up ? r.top - 4 : r.bottom + 4, left: Math.max(8, left), up });
        }}
        className={className}
      >
        {trigger}
      </button>
      {pos &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label={label}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              close();
            }}
            className="kiwi-pop-in fixed z-[120] overflow-y-auto rounded-xl border border-kiwi-border bg-kiwi-elevated p-2.5 text-kiwi-text shadow-lg"
            style={{
              width,
              left: pos.left,
              top: pos.up ? undefined : pos.top,
              bottom: pos.up ? window.innerHeight - pos.top : undefined,
              maxHeight: (pos.up ? pos.top : window.innerHeight - pos.top) - 8,
            }}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}
