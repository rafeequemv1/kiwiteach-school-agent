import { MAX_FOLDER_DEPTH } from '@kiwiteach/shared';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { failureText } from '../../review/errors';
import type { ExplorerFolder } from './types';

type Named = { id: string; name: string };

export const FIELD =
  'h-9 w-full min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm text-kiwi-text';
const CANCEL =
  'rounded-full px-4 py-2 font-medium text-[14px] text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-50';
const OK =
  'rounded-full bg-zinc-900 px-5 py-2 font-semibold text-[14px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900';

/** How deep a folder sits (1 at the top). */
export function depthOf(folder: ExplorerFolder, all: ExplorerFolder[]): number {
  let depth = 1;
  let parent = all.find((f) => f.id === folder.parentId);
  while (parent && depth < 10) {
    depth++;
    const next = parent.parentId;
    parent = all.find((f) => f.id === next);
  }
  return depth;
}

/** "Term 1 / Physics": a folder's path, for pickers. */
export function pathOf(folder: ExplorerFolder, all: ExplorerFolder[]): string {
  const names = [folder.name];
  let parent = all.find((f) => f.id === folder.parentId);
  while (parent && names.length < 10) {
    names.unshift(parent.name);
    const next = parent.parentId;
    parent = all.find((f) => f.id === next);
  }
  return names.join(' / ');
}

/** A small modal form with Cancel and a submit button, and the API's error. */
export function SmallDialog({
  title,
  submit,
  busy,
  error,
  onClose,
  onSubmit,
  danger = false,
  children,
}: {
  title: string;
  submit: string;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: () => void;
  danger?: boolean;
  children?: ReactNode;
}) {
  const send = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <Dialog labelledBy="small-dialog-title" onClose={() => !busy && onClose()}>
      <form
        onSubmit={send}
        className="grid w-full max-w-sm gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-raised"
      >
        <h3 id="small-dialog-title" className="font-semibold text-[17px]">
          {title}
        </h3>
        {children}
        {error ? (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(error)}
          </p>
        ) : null}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className={CANCEL}>
            {t('wsTests.cancel')}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={danger ? `${OK} bg-red-600 hover:bg-red-700 dark:bg-red-600` : OK}
          >
            {submit}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** New folder: its name, its school when several are shown, and the folder it goes in. */
export function NewFolderDialog({
  schools,
  schoolId: initialSchool,
  parentId: initialParent,
  folders,
  onCreate,
  onClose,
}: {
  schools: Named[];
  schoolId: string;
  parentId: string | null;
  folders: ExplorerFolder[];
  onCreate: (schoolId: string, name: string, parentId: string | null) => Promise<unknown>;
  onClose: () => void;
}) {
  const [schoolId, setSchoolId] = useState(initialSchool);
  const [parentId, setParentId] = useState(initialParent ?? '');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const parents = folders.filter(
    (f) => f.schoolId === schoolId && depthOf(f, folders) < MAX_FOLDER_DEPTH,
  );
  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onCreate(schoolId, name.trim(), parentId || null);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SmallDialog
      title={t('folders.new')}
      submit={t('folders.create')}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void create()}
    >
      <label className="grid gap-1 text-kiwi-muted text-xs">
        {t('folders.name')}
        <input
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          className={FIELD}
        />
      </label>
      {schools.length > 1 && (
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('folders.institute')}
          <select
            value={schoolId}
            onChange={(e) => {
              setSchoolId(e.target.value);
              setParentId('');
            }}
            className={FIELD}
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="grid gap-1 text-kiwi-muted text-xs">
        {t('folders.inside')}
        <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={FIELD}>
          <option value="">{t('folders.topLevel')}</option>
          {parents.map((f) => (
            <option key={f.id} value={f.id}>
              {pathOf(f, folders)}
            </option>
          ))}
        </select>
      </label>
    </SmallDialog>
  );
}

/** Rename or delete one folder. */
export function FolderEditDialog({
  folder,
  mode,
  onRename,
  onDelete,
  onClose,
}: {
  folder: ExplorerFolder;
  mode: 'rename' | 'delete';
  onRename: (folder: ExplorerFolder, name: string) => Promise<unknown>;
  onDelete: (folder: ExplorerFolder) => Promise<unknown>;
  onClose: () => void;
}) {
  const [name, setName] = useState(folder.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async () => {
    if (mode === 'rename' && !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await (mode === 'rename' ? onRename(folder, name.trim()) : onDelete(folder));
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SmallDialog
      title={
        mode === 'rename'
          ? t('folders.renameTitle')
          : t('folders.deleteTitle', { name: folder.name })
      }
      submit={mode === 'rename' ? t('folders.save') : t('folders.delete')}
      danger={mode === 'delete'}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void run()}
    >
      {mode === 'rename' ? (
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('folders.name')}
          <input
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            className={FIELD}
          />
        </label>
      ) : (
        <p className="text-[14px] text-kiwi-muted">{t('folders.deleteBody')}</p>
      )}
    </SmallDialog>
  );
}
