import { TEST_STATUSES, type TestStatus } from '@kiwiteach/shared';
import { CalendarDays, Copy, FolderInput, FolderOpen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { TestExplorer } from './explorer/explorer';
import { SmallDialog } from './explorer/folder-dialog';
import { KebabMenu } from './explorer/kebab-menu';
import { MoveDialog } from './explorer/move-dialog';
import type { ExplorerFolder, ExplorerItem, FolderActions } from './explorer/types';
import {
  daySeconds,
  shownStatus,
  type TestDetails,
  TestDetailsDialog,
  today,
} from './test-details-dialog';
import { useAllClassTests, useDeleteSchoolTest } from './use-class-tests';
import { useTestActions } from './use-test-actions';
import { useAllTestFolders, useFolderActions } from './use-test-folders';

export const shortDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

type Row = ExplorerItem & TestDetails;

/** Every school's class tests in the old app's explorer, newest change first. */
export function TestList({
  schools,
  onOpen,
  onNew,
}: {
  schools: { id: string; name: string }[];
  onOpen: (schoolId: string, testId: string) => void;
  onNew: (schoolId: string, folderId: string | null) => void;
}) {
  const schoolIds = schools.map((s) => s.id);
  const queries = useAllClassTests(schoolIds);
  const folderQueries = useAllTestFolders(schoolIds);
  const folderActions = useFolderActions();
  const actions = useTestActions();
  const del = useDeleteSchoolTest();
  const [details, setDetails] = useState<Row | null>(null);
  const [moving, setMoving] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);

  const items: Row[] = queries
    .flatMap((q, i) =>
      (q.data?.tests ?? []).map((test) => {
        const status = shownStatus(test);
        return {
          updatedAt: test.updatedAt,
          item: {
            id: test.id,
            schoolId: schools[i]?.id ?? '',
            name: test.name,
            classIds: test.classIds,
            questionCount: test.questionCount,
            written: test.paperKind === 'written',
            status,
            statusLabel: t(`testStatus.${status}`),
            date: test.createdAt,
            calendarDate: test.scheduledOn ? daySeconds(test.scheduledOn) : null,
            folderId: test.folderId,
            scheduledOn: test.scheduledOn,
          },
        };
      }),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((x) => x.item);
  const status = queries.some((q) => q.isError)
    ? 'error'
    : queries.some((q) => q.isPending)
      ? 'pending'
      : 'success';

  const folderList: ExplorerFolder[] = folderQueries.flatMap((q, i) =>
    (q.data?.folders ?? []).map((f) => ({
      id: f.id,
      schoolId: schools[i]?.id ?? '',
      name: f.name,
      parentId: f.parentId,
    })),
  );
  const folders: FolderActions = {
    folders: folderList,
    create: (schoolId, name, parentId) =>
      folderActions.create.mutateAsync({ schoolId, name, parentId }),
    rename: (f, name) =>
      folderActions.rename.mutateAsync({ schoolId: f.schoolId, folderId: f.id, name }),
    remove: (f) => folderActions.remove.mutateAsync({ schoolId: f.schoolId, folderId: f.id }),
    move: (picked, folderId) => {
      const schoolId = picked[0]?.schoolId ?? '';
      return actions.move.mutateAsync({
        schoolId,
        testIds: picked.map((p) => p.id),
        folderId,
      });
    },
  };

  const setStatus = (item: ExplorerItem, next: string) => {
    const row = items.find((i) => i.id === item.id);
    if (!row) return;
    const to = next as TestStatus;
    // As the old board: Scheduled keeps a day from today on, else today;
    // Done keeps a past day; Draft and Ready drop the day.
    const keep = row.scheduledOn && row.scheduledOn >= today() ? row.scheduledOn : today();
    const scheduledOn =
      to === 'scheduled' ? keep : to === 'done' ? (row.scheduledOn ?? null) : null;
    actions.update.mutate({ schoolId: row.schoolId, testId: row.id, status: to, scheduledOn });
  };

  const menu = (item: ExplorerItem) => {
    const row = items.find((i) => i.id === item.id);
    if (!row) return null;
    return (
      <KebabMenu
        label={t('testMenu.label', { name: row.name })}
        items={[
          {
            label: t('testMenu.open'),
            icon: FolderOpen,
            onClick: () => onOpen(row.schoolId, row.id),
          },
          {
            label: t('testMenu.details'),
            icon: CalendarDays,
            onClick: () => setDetails(row),
          },
          {
            label: t('testMenu.duplicate'),
            icon: Copy,
            onClick: () => actions.duplicate.mutate({ schoolId: row.schoolId, testId: row.id }),
          },
          { label: t('folders.moveToFolder'), icon: FolderInput, onClick: () => setMoving(row) },
          {
            label: t('wsTests.delete'),
            icon: Trash2,
            danger: true,
            onClick: () => setDeleting(row),
          },
        ]}
      />
    );
  };

  return (
    <>
      <TestExplorer
        viewKey="paper-tests"
        title={t('wsTests.classTitle')}
        subtitle={t('wsTests.classSubtitle')}
        newLabel={t('tests.new')}
        onNew={onNew}
        schools={schools}
        items={items}
        status={status}
        onRetry={() => {
          for (const q of queries) if (q.isError) void q.refetch();
        }}
        onOpen={(item) => onOpen(item.schoolId, item.id)}
        onDelete={(picked) =>
          Promise.all(picked.map((i) => del.mutateAsync({ schoolId: i.schoolId, testId: i.id })))
        }
        board={TEST_STATUSES.map((key) => ({ key, label: t(`testStatus.${key}`) }))}
        onBoardDrop={setStatus}
        dateHeader={t('wsTests.col.created')}
        calendarNote={t('testStatus.calendarNote')}
        classesLinked
        folders={folders}
        rowActions={menu}
      />
      {details && (
        <TestDetailsDialog
          schoolId={details.schoolId}
          test={details}
          onSave={(patch) =>
            actions.update.mutateAsync({ schoolId: details.schoolId, testId: details.id, ...patch })
          }
          onClose={() => setDetails(null)}
        />
      )}
      {moving && (
        <MoveDialog
          picked={[moving]}
          actions={folders}
          onDone={() => undefined}
          onClose={() => setMoving(null)}
        />
      )}
      {deleting && (
        <SmallDialog
          title={t('wsTests.deleteOne')}
          submit={t('wsTests.delete')}
          danger
          busy={del.isPending}
          error={del.error}
          onClose={() => setDeleting(null)}
          onSubmit={() =>
            del.mutate(
              { schoolId: deleting.schoolId, testId: deleting.id },
              { onSuccess: () => setDeleting(null) },
            )
          }
        >
          <p className="text-[14px] text-kiwi-muted">
            {t('wsTests.deleteBody', { names: `“${deleting.name}”` })}
          </p>
        </SmallDialog>
      )}
    </>
  );
}
