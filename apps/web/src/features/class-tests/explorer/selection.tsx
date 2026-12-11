import { CheckSquare, FolderInput, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import type { ExplorerItem } from './types';

const BAR_BUTTON =
  'inline-flex h-8 items-center gap-1.5 rounded-md border bg-kiwi-surface px-3 font-medium text-xs';

/** The old explorer's "N selected" bar, with bulk delete. */
export function SelectionBar({
  picked,
  allVisibleSelected,
  onToggleAll,
  onClear,
  onDelete,
  deletable = true,
  deniedText,
  onMove,
}: {
  picked: ExplorerItem[];
  allVisibleSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onDelete: (items: ExplorerItem[]) => Promise<unknown>;
  /** False when some picked test may not be deleted now: Delete is hidden. */
  deletable?: boolean;
  /** Why not, shown in place of Delete. */
  deniedText?: string;
  /** "Move to folder…", for tests that have folders. */
  onMove?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const names = picked.slice(0, 4).map((i) => `“${i.name}”`);
  const remove = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onDelete(picked);
      setConfirming(false);
      onClear();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-sky-200 border-b bg-sky-50 px-4 py-2 dark:border-sky-500/30 dark:bg-sky-500/10">
      <CheckSquare aria-hidden="true" className="size-4 text-sky-700 dark:text-sky-300" />
      <span className="font-medium text-sky-900 text-sm dark:text-sky-100">
        {t('wsTests.selected', { count: picked.length })}
      </span>
      {onMove && (
        <button
          type="button"
          onClick={onMove}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 font-medium text-white text-xs hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
        >
          <FolderInput aria-hidden="true" className="size-3.5" />
          {t('folders.moveToFolder')}
        </button>
      )}
      {deletable ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${BAR_BUTTON} border-red-200 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10`}
        >
          <Trash2 aria-hidden="true" className="size-3.5" />
          {t('wsTests.delete')}
        </button>
      ) : (
        deniedText && <span className="text-kiwi-muted text-xs">{deniedText}</span>
      )}
      <button
        type="button"
        onClick={onToggleAll}
        className={`${BAR_BUTTON} border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover`}
      >
        {allVisibleSelected ? t('wsTests.clearVisible') : t('wsTests.selectVisible')}
      </button>
      <button
        type="button"
        onClick={onClear}
        className="ml-auto inline-flex h-8 items-center gap-1 rounded-md px-2 font-medium text-kiwi-text-2 text-xs hover:bg-sky-100 dark:hover:bg-sky-500/20"
      >
        <X aria-hidden="true" className="size-3.5" />
        {t('wsTests.clear')}
      </button>
      {confirming && (
        <Dialog
          role="alertdialog"
          labelledBy="delete-tests-title"
          onClose={() => {
            if (!busy) setConfirming(false);
          }}
          backdrop="backdrop:bg-black/35 backdrop:backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-raised">
            <h3 id="delete-tests-title" className="font-semibold text-[17px]">
              {picked.length === 1
                ? t('wsTests.deleteOne')
                : t('wsTests.deleteMany', { count: picked.length })}
            </h3>
            <p className="mt-2 text-[14px] text-kiwi-muted">
              {t('wsTests.deleteBody', {
                names:
                  names.join(', ') +
                  (picked.length > 4 ? t('wsTests.deleteMore', { count: picked.length - 4 }) : ''),
              })}
            </p>
            {failed && (
              <p role="alert" className="mt-2 text-kiwi-danger text-sm">
                {t('wsTests.deleteFailed')}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="rounded-full px-4 py-2 font-medium text-[15px] text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-50"
              >
                {t('wsTests.cancel')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove()}
                className="rounded-full bg-red-600 px-5 py-2 font-semibold text-[15px] text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? t('wsTests.deleting') : t('wsTests.delete')}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
