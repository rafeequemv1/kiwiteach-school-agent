import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';

export const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal dialog on the native <dialog> element, opened with showModal(), so
 * the page behind it is inert. Escape (the cancel event) calls onClose, and the
 * owner decides whether to unmount it. Focus moves to `initialFocus` or the
 * first focusable element on open, and back to where it was (or to
 * `returnFocus`) on close. A popup inside should preventDefault its own Escape
 * so that only the popup closes.
 *
 * The <dialog> covers the viewport and lays out its child; `className` sets
 * that layout (alignment, padding) and `backdrop` the ::backdrop's look.
 */
export function Dialog({
  onClose,
  role = 'dialog',
  label,
  labelledBy,
  initialFocus,
  returnFocus,
  closeOnBackdrop = false,
  backdrop = 'backdrop:bg-black/40',
  className = 'items-center justify-center p-4',
  children,
}: {
  onClose: () => void;
  role?: 'dialog' | 'alertdialog';
  label?: string;
  labelledBy?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  returnFocus?: RefObject<HTMLElement | null>;
  /** A press on the dimmed area around the content closes it. */
  closeOnBackdrop?: boolean;
  backdrop?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  // Runs once per opening; the refs are read when needed.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.open) el.showModal();
    (initialFocus?.current ?? el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();

    const onCancel = (e: Event) => {
      e.preventDefault();
      close.current();
    };
    // The browser can close it anyway (Escape pressed twice). Ask the owner,
    // and open it again if they keep it.
    const onNativeClose = () => {
      close.current();
      requestAnimationFrame(() => {
        if (el.isConnected && !el.open) el.showModal();
      });
    };
    el.addEventListener('cancel', onCancel);
    el.addEventListener('close', onNativeClose);
    return () => {
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('close', onNativeClose);
      if (el.open) el.close();
      const back = returnFocus?.current ?? before;
      if (back?.isConnected) back.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      aria-label={label}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 m-0 size-full max-h-none max-w-none overflow-y-auto border-0 bg-transparent text-inherit outline-none open:flex ${backdrop} ${className}`}
    >
      {children}
    </dialog>
  );
}
