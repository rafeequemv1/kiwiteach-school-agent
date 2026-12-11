import { Folder, FolderOpen, Inbox, Layers, Pencil, Trash2 } from 'lucide-react';
import { type DragEvent, useState } from 'react';
import { t } from '../../../i18n';
import { FolderEditDialog } from './folder-dialog';
import {
  dragItemId,
  type ExplorerFolder,
  type ExplorerItem,
  type FolderActions,
  type FolderFilter,
  isItemDrag,
} from './types';

type Named = { id: string; name: string };

const LABEL = 'mb-2 font-black text-[10px] text-kiwi-faint uppercase tracking-widest';
const ROW =
  'group flex min-h-8 w-full items-center gap-1.5 rounded-md pr-1 text-left text-[12.5px] transition-colors';
const ICON_BUTTON =
  'inline-flex size-6 shrink-0 items-center justify-center rounded text-kiwi-muted opacity-0 hover:bg-kiwi-surface-muted hover:text-kiwi-text focus-visible:opacity-100 group-hover:opacity-100';

/**
 * The folder column under the filters (the old explorer's folders): all
 * tests, those in no folder, and each school's folder tree. Tests dropped on
 * a folder move into it.
 */
export function FolderTree({
  actions,
  schools,
  school,
  items,
  filter,
  onFilter,
}: {
  actions: FolderActions;
  schools: Named[];
  /** The institute filter: 'all' or a school id. */
  school: string;
  items: ExplorerItem[];
  filter: FolderFilter;
  onFilter: (filter: FolderFilter) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    folder: ExplorerFolder;
    mode: 'rename' | 'delete';
  } | null>(null);
  const shownSchools = schools.filter((s) => school === 'all' || s.id === school);
  const counts = new Map<string, number>();
  for (const i of items) {
    const key = i.folderId ?? 'unfiled';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const drop = (target: string | null, schoolId: string | null) => ({
    onDragOver: (e: DragEvent) => {
      if (!isItemDrag(e)) return;
      e.preventDefault();
      setOver(target ?? 'unfiled');
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(null);
      const id = dragItemId(e);
      const item = items.find((i) => i.id === id);
      if (!item || (schoolId && item.schoolId !== schoolId)) return;
      if ((item.folderId ?? null) !== target) void actions.move([item], target);
    },
  });

  const row = (active: boolean, dropKey: string) =>
    `${ROW} ${
      over === dropKey
        ? 'bg-sky-50 ring-1 ring-sky-300 dark:bg-sky-500/10'
        : active
          ? 'bg-kiwi-surface-muted font-semibold text-kiwi-text'
          : 'text-kiwi-text-2 hover:bg-kiwi-hover'
    }`;

  const tree = (schoolId: string, parentId: string | null, depth: number) =>
    actions.folders
      .filter((f) => f.schoolId === schoolId && f.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((f) => {
        const Icon = filter === f.id ? FolderOpen : Folder;
        return (
          <li key={f.id}>
            <div className={row(filter === f.id, f.id)} {...drop(f.id, f.schoolId)}>
              <button
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => onFilter(f.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 py-1"
                style={{ paddingLeft: 8 + depth * 14 }}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 text-sky-600" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-[11px] text-kiwi-faint tabular-nums">
                  {counts.get(f.id) ?? 0}
                </span>
              </button>
              <button
                type="button"
                aria-label={t('folders.renameNamed', { name: f.name })}
                title={t('folders.rename')}
                onClick={() => setEditing({ folder: f, mode: 'rename' })}
                className={ICON_BUTTON}
              >
                <Pencil aria-hidden="true" className="size-3" />
              </button>
              <button
                type="button"
                aria-label={t('folders.deleteNamed', { name: f.name })}
                title={t('folders.delete')}
                onClick={() => setEditing({ folder: f, mode: 'delete' })}
                className={ICON_BUTTON}
              >
                <Trash2 aria-hidden="true" className="size-3" />
              </button>
            </div>
            <ul>{tree(schoolId, f.id, depth + 1)}</ul>
          </li>
        );
      });

  return (
    <div>
      <p className={LABEL}>{t('folders.title')}</p>
      <ul className="grid gap-0.5" aria-label={t('folders.title')}>
        <li>
          <button
            type="button"
            aria-pressed={filter === 'all'}
            onClick={() => onFilter('all')}
            className={`${row(filter === 'all', 'all')} px-2 py-1`}
          >
            <Layers aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
            <span className="flex-1">{t('folders.allTests')}</span>
            <span className="text-[11px] text-kiwi-faint tabular-nums">{items.length}</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            aria-pressed={filter === 'unfiled'}
            onClick={() => onFilter('unfiled')}
            className={`${row(filter === 'unfiled', 'unfiled')} px-2 py-1`}
            {...drop(null, null)}
          >
            <Inbox aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
            <span className="flex-1">{t('folders.unfiled')}</span>
            <span className="text-[11px] text-kiwi-faint tabular-nums">
              {counts.get('unfiled') ?? 0}
            </span>
          </button>
        </li>
        {shownSchools.map((s) => {
          const nodes = tree(s.id, null, 0);
          if (nodes.length === 0) return null;
          return (
            <li key={s.id} className="mt-1">
              {shownSchools.length > 1 && (
                <p className="truncate px-2 pt-1 pb-0.5 font-semibold text-[10px] text-kiwi-faint uppercase tracking-wide">
                  {s.name}
                </p>
              )}
              <ul>{nodes}</ul>
            </li>
          );
        })}
      </ul>
      {actions.folders.length === 0 && (
        <p className="mt-1 px-2 text-[12px] text-kiwi-muted">{t('folders.none')}</p>
      )}
      {editing && (
        <FolderEditDialog
          folder={editing.folder}
          mode={editing.mode}
          onRename={actions.rename}
          onDelete={async (f) => {
            await actions.remove(f);
            if (filter === f.id) onFilter('all');
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
