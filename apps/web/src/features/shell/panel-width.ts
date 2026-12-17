import { useState } from 'react';

/** The left panel's width in pixels. */
export const SIDEBAR = { min: 200, max: 420, initial: 248, strip: 68, closeBelow: 160 } as const;
/** The chat's share of the width beside the open right panel, in percent. */
export const CHAT_SHARE = { min: 25, max: 75, initial: 42 } as const;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export interface SidebarState {
  width: number;
  collapsed: boolean;
}

/** The left panel after its edge is dragged to x: a narrow drag folds it to icons. */
export function sidebarAt(x: number, was: SidebarState): SidebarState {
  if (x < SIDEBAR.closeBelow) return { ...was, collapsed: true };
  return { width: clamp(Math.round(x), SIDEBAR.min, SIDEBAR.max), collapsed: false };
}

/** The left panel after an arrow key: left from the narrowest folds it, right opens it. */
export function sidebarStep(px: number, was: SidebarState): SidebarState {
  if (was.collapsed) return px > 0 ? { width: SIDEBAR.min, collapsed: false } : was;
  if (px < 0 && was.width <= SIDEBAR.min) return { ...was, collapsed: true };
  return { width: clamp(was.width + px, SIDEBAR.min, SIDEBAR.max), collapsed: false };
}

export const chatShare = (percent: number) => clamp(percent, CHAT_SHARE.min, CHAT_SHARE.max);

/** A saved number, or the starting one when nothing usable is saved. */
export function savedNumber(raw: string | null, min: number, max: number, initial: number) {
  const n = raw === null || raw.trim() === '' ? Number.NaN : Number(raw);
  return Number.isFinite(n) ? clamp(n, min, max) : initial;
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered; fine.
  }
}

const COLLAPSED_KEY = 'kiwi_sidebar_collapsed';
const WIDTH_KEY = 'kiwi_sidebar_width';
const SHARE_KEY = 'kt.agent.chatShare';

/** The left panel's width and whether it is folded, remembered on this device. */
export function useSidebarWidth() {
  const [state, setState] = useState<SidebarState>(() => ({
    width: savedNumber(load(WIDTH_KEY), SIDEBAR.min, SIDEBAR.max, SIDEBAR.initial),
    collapsed: load(COLLAPSED_KEY) === '1',
  }));
  const change = (next: (was: SidebarState) => SidebarState) =>
    setState((was) => {
      const now = next(was);
      save(WIDTH_KEY, String(now.width));
      save(COLLAPSED_KEY, now.collapsed ? '1' : '0');
      return now;
    });
  return {
    ...state,
    toggle: () => change((was) => ({ ...was, collapsed: !was.collapsed })),
    dragTo: (x: number) => change((was) => sidebarAt(x, was)),
    step: (px: number) => change((was) => sidebarStep(px, was)),
    reset: () => change(() => ({ width: SIDEBAR.initial, collapsed: false })),
  };
}

/** The chat's share of the width beside the right panel, remembered on this device. */
export function useChatShare() {
  const [share, setState] = useState(() =>
    savedNumber(load(SHARE_KEY), CHAT_SHARE.min, CHAT_SHARE.max, CHAT_SHARE.initial),
  );
  const setShare = (percent: number) => {
    const next = chatShare(percent);
    setState(next);
    save(SHARE_KEY, String(next));
  };
  return { share, setShare };
}
