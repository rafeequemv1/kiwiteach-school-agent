import { useState } from 'react';

const LIMIT = 50;

/**
 * Undo and redo for the paper's edits in this session: each entry is the
 * question list (ids, in order) before an edit; the API sets it back.
 */
export function usePaperHistory() {
  const [undo, setUndo] = useState<string[][]>([]);
  const [redo, setRedo] = useState<string[][]>([]);
  return {
    canUndo: undo.length > 0,
    canRedo: redo.length > 0,
    /** An edit went through; `before` is the list it changed. */
    record(before: string[]) {
      setUndo((u) => [...u.slice(-(LIMIT - 1)), before]);
      setRedo([]);
    },
    /** The list to go back to, and what to call once it is set. */
    undo(current: string[]) {
      const target = undo.at(-1);
      return target
        ? {
            target,
            done: () => {
              setUndo((u) => u.slice(0, -1));
              setRedo((r) => [...r, current]);
            },
          }
        : null;
    },
    redo(current: string[]) {
      const target = redo.at(-1);
      return target
        ? {
            target,
            done: () => {
              setRedo((r) => r.slice(0, -1));
              setUndo((u) => [...u, current]);
            },
          }
        : null;
    },
  };
}
