import { type Integrity, integrityTotal } from '@kiwiteach/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Integrity signals during an online test, as the old exam runner logged them:
 * leaving fullscreen, switching to another tab or window, and copy, cut or
 * paste (which are also blocked). Counts are kept on this device and sent with
 * autosaves; the attempt's Durable Object keeps the highest it has seen.
 */

export type IntegrityKind = keyof Integrity;

/** A hidden tab and the window blur that comes with it are one switch. */
const SAME_SWITCH_MS = 1500;
const keyFor = (storageKey: string) => `${storageKey}:integrity`;

function readStored(storageKey: string): Integrity {
  try {
    const raw = localStorage.getItem(keyFor(storageKey));
    if (raw) return { fullscreenExits: 0, tabSwitches: 0, clipboard: 0, ...JSON.parse(raw) };
  } catch {
    // Start from zero.
  }
  return { fullscreenExits: 0, tabSwitches: 0, clipboard: 0 };
}

/** Fullscreen is asked for only where the browser supports it and the screen is not a phone's. */
export function canFullscreen(): boolean {
  return (
    typeof document.documentElement.requestFullscreen === 'function' &&
    !window.matchMedia('(max-width: 768px)').matches
  );
}

export function useIntegrity({
  storageKey,
  active,
  onEvent,
}: {
  /** Where this attempt's counts are kept on this device. */
  storageKey: string;
  /** False once submitted, or while the fullscreen gate is showing. */
  active: boolean;
  onEvent: (kind: IntegrityKind, counts: Integrity) => void;
}) {
  const counts = useRef<Integrity>(readStored(storageKey));
  const [total, setTotal] = useState(() => integrityTotal(counts.current));
  const lastSwitch = useRef(0);
  const wasFullscreen = useRef(false);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  const record = useCallback(
    (kind: IntegrityKind) => {
      counts.current = { ...counts.current, [kind]: counts.current[kind] + 1 };
      try {
        localStorage.setItem(keyFor(storageKey), JSON.stringify(counts.current));
      } catch {
        // The server copy is enough.
      }
      setTotal(integrityTotal(counts.current));
      handler.current(kind, counts.current);
    },
    [storageKey],
  );

  useEffect(() => {
    if (!active) return;
    wasFullscreen.current = document.fullscreenElement !== null;
    const tabSwitch = () => {
      const t = Date.now();
      if (t - lastSwitch.current < SAME_SWITCH_MS) return;
      lastSwitch.current = t;
      record('tabSwitches');
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') tabSwitch();
    };
    const onFullscreen = () => {
      const now = document.fullscreenElement !== null;
      if (wasFullscreen.current && !now) record('fullscreenExits');
      wasFullscreen.current = now;
    };
    const onClipboard = (e: Event) => {
      e.preventDefault();
      record('clipboard');
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', tabSwitch);
    document.addEventListener('fullscreenchange', onFullscreen);
    for (const type of ['copy', 'cut', 'paste']) document.addEventListener(type, onClipboard);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', tabSwitch);
      document.removeEventListener('fullscreenchange', onFullscreen);
      for (const type of ['copy', 'cut', 'paste']) document.removeEventListener(type, onClipboard);
    };
  }, [active, record]);

  return { counts, total };
}

export function clearIntegrity(storageKey: string) {
  try {
    localStorage.removeItem(keyFor(storageKey));
  } catch {
    // Nothing kept.
  }
}
