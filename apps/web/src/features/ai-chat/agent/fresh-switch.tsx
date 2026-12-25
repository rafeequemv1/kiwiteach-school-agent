import { useState } from 'react';
import { t } from '../../../i18n';

const STORE = 'kiwi_chat_fresh_only';

/** The chat's "Fresh questions only" switch: on until the teacher turns it off, kept in this browser. */
export function useFreshOnly() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(STORE) !== '0';
    } catch {
      return true;
    }
  });
  return {
    on,
    toggle: () => {
      const next = !on;
      setOn(next);
      try {
        localStorage.setItem(STORE, next ? '1' : '0');
      } catch {
        // Kept for this visit only.
      }
    },
  };
}
export type FreshOnly = ReturnType<typeof useFreshOnly>;

export function FreshSwitch({ fresh: { on, toggle } }: { fresh: FreshOnly }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t('usage.fresh')}
      title={t(on ? 'usage.freshOn' : 'usage.freshOff')}
      onClick={toggle}
      className="flex h-7 pointer-coarse:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-1.5 font-medium text-[12px] text-kiwi-text-2 transition-colors hover:bg-kiwi-hover hover:text-kiwi-text"
    >
      <span
        aria-hidden="true"
        className={`flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-brand-600' : 'bg-kiwi-border-strong'}`}
      >
        <span
          className={`size-2.5 rounded-full bg-white transition-transform ${on ? 'translate-x-2.5' : ''}`}
        />
      </span>
      {t('usage.freshShort')}
    </button>
  );
}
