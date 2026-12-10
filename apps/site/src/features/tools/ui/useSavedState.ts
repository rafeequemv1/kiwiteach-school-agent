import { useEffect, useState } from 'react';

/**
 * useState that remembers a tool's inputs in this browser (localStorage), so a teacher who comes back
 * finds their last paper. Falls back to the default when storage is unavailable or the shape changed.
 */
export function useSavedState<T extends object>(
  key: string,
  initial: () => T,
): [T, (next: T | ((prev: T) => T)) => void, () => void] {
  const storageKey = `kiwiteach.tools.${key}.v1`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = initial();
        if (parsed && typeof parsed === 'object' && Object.keys(base).every((k) => k in parsed))
          return parsed as T;
      }
    } catch {
      /* ignore */
    }
    return initial();
  });
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        /* ignore */
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [storageKey, value]);
  const reset = () => setValue(initial());
  return [value, setValue, reset];
}
