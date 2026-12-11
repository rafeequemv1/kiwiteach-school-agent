import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { FOCUSABLE } from './dialog';

const ITEMS = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';
const FIELDS = 'input, select, textarea';

/**
 * Keyboard behaviour for a role="menu" popup: the first item takes focus when
 * it opens (or when `focusKey` changes, for submenus), the arrows, Home and End
 * move between items, ArrowRight opens a row's submenu and ArrowLeft calls
 * `onBack`, Escape closes and returns focus to the trigger, Tab closes.
 *
 * `trigger` finds the button that opened it; without it, whatever had focus
 * when the menu mounted.
 */
export function useMenuKeys<T extends HTMLElement = HTMLDivElement>({
  onClose,
  onBack,
  trigger,
  focusKey,
  initial,
}: {
  onClose: () => void;
  onBack?: () => void;
  trigger?: (menu: T | null) => HTMLElement | null | undefined;
  focusKey?: unknown;
  /** Where focus goes on open, instead of the first item. */
  initial?: (menu: T) => HTMLElement | null | undefined;
}) {
  const ref = useRef<T>(null);
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
  }, []);

  const items = () =>
    [...(ref.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])].filter(
      (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true',
    );

  // Focus moves when the menu (or submenu) changes, not on every render.
  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const all = items();
    const target =
      initial?.(menu) ??
      all.find((el) => !el.hasAttribute('data-menu-back')) ??
      [...menu.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
        (el) => !el.hasAttribute('data-menu-back'),
      ) ??
      all[0] ??
      menu.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
  }, [focusKey]);

  /** Puts focus back on the trigger, before the menu goes away. */
  const restore = () => {
    const el = trigger?.(ref.current) ?? opener.current;
    if (el?.isConnected) el.focus();
  };

  const onKeyDown = (e: KeyboardEvent<T>) => {
    const inField = (e.target as HTMLElement).closest(FIELDS) !== null;
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const move = (i: number) => {
      e.preventDefault();
      list[(i + list.length) % list.length]?.focus();
    };
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        restore();
        onClose();
        return;
      case 'Tab':
        restore();
        onClose();
        return;
    }
    if (inField || list.length === 0) return;
    switch (e.key) {
      case 'ArrowDown':
        return move(at + 1);
      case 'ArrowUp':
        return move(at < 0 ? -1 : at - 1);
      case 'Home':
        return move(0);
      case 'End':
        return move(-1);
      case 'ArrowRight': {
        const el = list[at];
        if (el?.hasAttribute('aria-haspopup')) {
          e.preventDefault();
          el.click();
        }
        return;
      }
      case 'ArrowLeft':
        if (onBack) {
          e.preventDefault();
          onBack();
        }
        return;
    }
  };

  return { ref, onKeyDown, restore };
}

/** Closes a popup on a press outside `inside` and, unless `onEscape` is false, on Escape. */
export function useDismiss(
  open: boolean,
  inside: RefObject<HTMLElement | null>[],
  onDismiss: () => void,
  { onEscape = true }: { onEscape?: boolean } = {},
) {
  const dismiss = useRef(onDismiss);
  useLayoutEffect(() => {
    dismiss.current = onDismiss;
  });
  // The refs are stable; only opening and closing matter.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!inside.some((r) => r.current?.contains(e.target as Node))) dismiss.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) dismiss.current();
    };
    document.addEventListener('mousedown', onDoc);
    if (onEscape) document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onEscape]);
}
