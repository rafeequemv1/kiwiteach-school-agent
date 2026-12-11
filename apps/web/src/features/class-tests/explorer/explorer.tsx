import { routes } from '@kiwiteach/shared';
import { useQueries } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { PAGE } from '../../../workspace';
import { BoardView } from './board-view';
import { CalendarView } from './calendar-view';
import { ExplorerFilters } from './filters';
import { NewFolderDialog } from './folder-dialog';
import { FolderTree } from './folder-tree';
import { DetailsView, IconsView } from './list-views';
import { MoveDialog } from './move-dialog';
import { SelectionBar } from './selection';
import {
  type BoardColumn,
  type ExplorerItem,
  type FolderActions,
  type FolderFilter,
  useViewMode,
} from './types';
import { ViewToggle } from './view-toggle';

type Named = { id: string; name: string };

const NEW_BUTTON =
  'inline-flex h-9 items-center rounded-md bg-zinc-900 px-3 font-medium text-white text-xs shadow hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200';
const FOLDER_BUTTON =
  'inline-flex h-9 items-center rounded-md border border-kiwi-border bg-kiwi-surface px-3 font-medium text-kiwi-text text-xs shadow-sm hover:bg-kiwi-hover disabled:cursor-not-allowed disabled:text-kiwi-muted disabled:hover:bg-kiwi-surface';
const MESSAGE = 'py-12 text-center text-kiwi-muted text-sm';

/** Every school's classes, for the filter column and the "Class · Institute" cells. */
function useAllClasses(schools: Named[]) {
  return useQueries({
    queries: schools.map((s) => ({
      queryKey: ['classes', s.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classes, { params: { schoolId: s.id }, signal }),
    })),
  });
}

/**
 * The old app's test explorer (teacher/Test/TestDashboard.tsx): a header with
 * New test and a view switcher, institutes and classes on the left, and the
 * tests as icons, a table, a board or a calendar.
 */
export function TestExplorer({
  viewKey,
  title,
  subtitle,
  newLabel,
  onNew,
  schools,
  items,
  status,
  onRetry,
  onOpen,
  onDelete,
  canDelete,
  deleteDenied,
  board,
  dateHeader,
  calendarNote,
  classesLinked,
  folders,
  rowActions,
  onBoardDrop,
}: {
  viewKey: string;
  title: string;
  subtitle: string;
  newLabel: string;
  /** New test, in the folder being shown when there is one. */
  onNew: (schoolId: string, folderId: string | null) => void;
  schools: Named[];
  items: ExplorerItem[];
  status: 'pending' | 'error' | 'success';
  onRetry: () => void;
  onOpen: (item: ExplorerItem) => void;
  onDelete: (items: ExplorerItem[]) => Promise<unknown>;
  /** Whether this person may delete a test now; every test when left out. */
  canDelete?: (item: ExplorerItem) => boolean;
  /** Shown in place of Delete when canDelete refuses one of the picked tests. */
  deleteDenied?: string;
  /** Board columns, or null when these tests have no statuses to sort by. */
  board: BoardColumn[] | null;
  dateHeader: string;
  calendarNote: string;
  classesLinked: boolean;
  /** Folders, for tests that have them (the "New folder" button stays off without). */
  folders?: FolderActions;
  /** The ⋮ menu on each test. */
  rowActions?: (item: ExplorerItem) => ReactNode;
  /** A card dropped on a board column. */
  onBoardDrop?: (item: ExplorerItem, status: string) => void;
}) {
  const [savedMode, setMode] = useViewMode(viewKey);
  const mode = savedMode === 'kanban' && !board ? 'list' : savedMode;
  const [school, setSchool] = useState('all');
  const [classId, setClassId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [folder, setFolder] = useState<FolderFilter>('all');
  const [newFolder, setNewFolder] = useState(false);
  const [moving, setMoving] = useState<ExplorerItem[] | null>(null);

  const classQueries = useAllClasses(schools);
  const schoolNames = useMemo(() => new Map(schools.map((s) => [s.id, s.name])), [schools]);
  const classNames = new Map<string, string>();
  for (const q of classQueries) for (const c of q.data?.classes ?? []) classNames.set(c.id, c.name);
  const schoolIndex = schools.findIndex((s) => s.id === school);
  const schoolClasses = schoolIndex >= 0 ? classQueries[schoolIndex] : undefined;

  const inSchoolAndClass = items.filter(
    (i) =>
      (school === 'all' || i.schoolId === school) &&
      (!classesLinked || !classId || (i.classIds ?? []).includes(classId)),
  );
  const visible = inSchoolAndClass.filter(
    (i) =>
      !folders || folder === 'all' || (folder === 'unfiled' ? !i.folderId : i.folderId === folder),
  );
  const picked = visible.filter((i) => selected.has(i.id));
  const allVisibleSelected = visible.length > 0 && picked.length === visible.length;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected(allVisibleSelected ? new Set() : new Set(visible.map((i) => i.id)));
  const chooseSchool = (id: string) => {
    setSchool(id);
    setClassId(null);
    setSelected(new Set());
    const current = folders?.folders.find((f) => f.id === folder);
    if (current && id !== 'all' && current.schoolId !== id) setFolder('all');
  };
  const chooseFolder = (next: FolderFilter) => {
    setFolder(next);
    setSelected(new Set());
  };
  const currentFolder = folders?.folders.find((f) => f.id === folder);

  const viewProps = {
    items: visible,
    classNames,
    schoolNames,
    selected,
    onToggle: toggle,
    onOpen,
    draggable: !!folders || !!onBoardDrop,
    actions: rowActions,
  };
  const filtered = school !== 'all' || classId !== null || (!!folders && folder !== 'all');
  const listy = mode === 'icons' || mode === 'list';

  let body: ReactNode;
  if (status === 'pending') body = <p className={MESSAGE}>{t('wsTests.loading')}</p>;
  else if (status === 'error') {
    body = (
      <div className={`${MESSAGE} grid justify-items-center gap-3`}>
        {t('wsTests.loadFailed')}
        <button type="button" onClick={onRetry} className={FOLDER_BUTTON}>
          {t('wsTests.retry')}
        </button>
      </div>
    );
  } else if (listy && visible.length === 0) {
    body = <p className={MESSAGE}>{filtered ? t('wsTests.emptyFiltered') : t('wsTests.empty')}</p>;
  } else if (mode === 'icons') body = <IconsView {...viewProps} />;
  else if (mode === 'list') {
    body = (
      <DetailsView
        {...viewProps}
        dateHeader={dateHeader}
        allSelected={allVisibleSelected}
        onToggleAll={toggleAll}
      />
    );
  } else if (mode === 'kanban' && board) {
    body = <BoardView {...viewProps} columns={board} onDrop={onBoardDrop} />;
  } else body = <CalendarView items={visible} note={calendarNote} onOpen={onOpen} />;

  return (
    <div className={PAGE}>
      <header className="shrink-0 border-kiwi-border border-b bg-kiwi-surface px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-3">
          <div>
            <h1 className="font-semibold text-kiwi-text text-lg tracking-tight">{title}</h1>
            <p className="text-[13px] text-kiwi-muted">{subtitle}</p>
          </div>
          <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onNew(
                    currentFolder?.schoolId ?? (school !== 'all' ? school : (schools[0]?.id ?? '')),
                    currentFolder?.id ?? null,
                  )
                }
                className={NEW_BUTTON}
              >
                {newLabel}
              </button>
              {folders ? (
                <button type="button" onClick={() => setNewFolder(true)} className={FOLDER_BUTTON}>
                  {t('wsTests.newFolder')}
                </button>
              ) : (
                <span title={t('wsTests.noFolders')}>
                  <button type="button" disabled className={FOLDER_BUTTON}>
                    {t('wsTests.newFolder')}
                  </button>
                </span>
              )}
            </div>
            <div className="mx-auto">
              <ViewToggle mode={mode} onChange={setMode} boardDisabled={!board} />
            </div>
            <div className="hidden md:block" />
          </div>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <ExplorerFilters
          schools={schools}
          school={school}
          onSchool={chooseSchool}
          classes={schoolClasses?.data?.classes ?? []}
          classesLoaded={schoolClasses?.isSuccess ?? false}
          classId={classId}
          onClass={setClassId}
          classesLinked={classesLinked}
        >
          {folders && (
            <FolderTree
              actions={folders}
              schools={schools}
              school={school}
              items={inSchoolAndClass}
              filter={folder}
              onFilter={chooseFolder}
            />
          )}
        </ExplorerFilters>
        <div
          className={`flex min-h-0 flex-1 flex-col ${listy ? 'overflow-y-auto' : 'overflow-hidden'}`}
        >
          {listy && picked.length > 0 && (
            <SelectionBar
              picked={picked}
              allVisibleSelected={allVisibleSelected}
              onToggleAll={toggleAll}
              onClear={() => setSelected(new Set())}
              onDelete={onDelete}
              deletable={!canDelete || picked.every(canDelete)}
              deniedText={deleteDenied}
              onMove={folders ? () => setMoving(picked) : undefined}
            />
          )}
          {listy || status !== 'success' ? (
            <div className="mx-auto w-full max-w-6xl p-4">{body}</div>
          ) : mode === 'kanban' ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2 md:p-3">{body}</div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3 md:p-4">
              <div className="mx-auto h-full min-h-[420px] w-full max-w-5xl">{body}</div>
            </div>
          )}
        </div>
      </div>
      {folders && newFolder && (
        <NewFolderDialog
          schools={school === 'all' ? schools : schools.filter((s) => s.id === school)}
          schoolId={currentFolder?.schoolId ?? (school !== 'all' ? school : (schools[0]?.id ?? ''))}
          parentId={currentFolder?.id ?? null}
          folders={folders.folders}
          onCreate={folders.create}
          onClose={() => setNewFolder(false)}
        />
      )}
      {folders && moving && (
        <MoveDialog
          picked={moving}
          actions={folders}
          onDone={() => setSelected(new Set())}
          onClose={() => setMoving(null)}
        />
      )}
    </div>
  );
}
