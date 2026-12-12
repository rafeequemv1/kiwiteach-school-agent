import { type ExamSummary, examRunning, type Permission } from '@kiwiteach/shared';
import { CalendarClock, CopyPlus, FolderInput, FolderOpen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { TestExplorer } from '../class-tests/explorer/explorer';
import { KebabMenu } from '../class-tests/explorer/kebab-menu';
import { MoveDialog } from '../class-tests/explorer/move-dialog';
import type { ExplorerFolder, ExplorerItem, FolderActions } from '../class-tests/explorer/types';
import { useAllTestFolders, useFolderActions } from '../class-tests/use-test-folders';
import { DuplicateExamDialog, EditWindowDialog, windowEditable } from './exam-dialogs';
import { type ExamState, examState } from './exam-state';
import { useAllOnlineExams, useDeleteSchoolExam, useExamChanges } from './use-online-exams';

const STATES: ExamState[] = ['upcoming', 'live', 'closed'];

type Row = ExplorerItem & { exam: ExamSummary };

/**
 * Every school's online tests in the old app's explorer, latest opening
 * first, filed in the same folders as the school's class tests.
 */
export function ExamList({
  schools,
  onOpen,
  onNew,
}: {
  schools: { id: string; name: string; permissions: Permission[] }[];
  onOpen: (schoolId: string, examId: string) => void;
  onNew: (schoolId: string) => void;
}) {
  const schoolIds = schools.map((s) => s.id);
  const queries = useAllOnlineExams(schoolIds);
  const folderQueries = useAllTestFolders(schoolIds);
  const folderActions = useFolderActions();
  const changes = useExamChanges();
  const del = useDeleteSchoolExam();
  const [moving, setMoving] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [copying, setCopying] = useState<Row | null>(null);
  const admins = new Set(
    schools.filter((s) => s.permissions.includes('members.manage')).map((s) => s.id),
  );
  const running = new Set<string>();
  const items: Row[] = queries
    .flatMap((q, i) =>
      (q.data?.exams ?? []).map((exam) => {
        const state = examState(exam);
        if (examRunning(exam, Date.now() / 1000)) running.add(exam.id);
        return {
          id: exam.id,
          schoolId: schools[i]?.id ?? '',
          name: exam.name,
          classIds: exam.classIds,
          questionCount: exam.questionCount,
          status: state,
          statusLabel: t(`exams.state.${state}`),
          date: exam.opensAt,
          folderId: exam.folderId,
          exam,
        };
      }),
    )
    .sort((a, b) => b.date - a.date);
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
    move: (picked, folderId) =>
      changes.move.mutateAsync({
        schoolId: picked[0]?.schoolId ?? '',
        examIds: picked.map((p) => p.id),
        folderId,
      }),
  };

  const canDelete = (item: ExplorerItem) => admins.has(item.schoolId) && !running.has(item.id);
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
          ...(windowEditable(row.exam)
            ? [
                {
                  label: t('exams.editWindow'),
                  icon: CalendarClock,
                  onClick: () => setEditing(row),
                },
              ]
            : []),
          { label: t('exams.duplicate'), icon: CopyPlus, onClick: () => setCopying(row) },
          { label: t('folders.moveToFolder'), icon: FolderInput, onClick: () => setMoving(row) },
          ...(canDelete(row)
            ? [
                {
                  label: t('wsTests.delete'),
                  icon: Trash2,
                  danger: true,
                  onClick: () => del.mutate({ schoolId: row.schoolId, examId: row.id }),
                },
              ]
            : []),
        ]}
      />
    );
  };

  return (
    <>
      <TestExplorer
        viewKey="online-exams"
        title={t('wsTests.onlineTitle')}
        subtitle={t('wsTests.onlineSubtitle')}
        newLabel={t('exams.new')}
        onNew={onNew}
        schools={schools}
        items={items}
        status={status}
        onRetry={() => {
          for (const q of queries) if (q.isError) void q.refetch();
        }}
        onOpen={(item) => onOpen(item.schoolId, item.id)}
        canDelete={canDelete}
        deleteDenied={t('exams.cannotDelete')}
        onDelete={(picked) =>
          Promise.all(picked.map((i) => del.mutateAsync({ schoolId: i.schoolId, examId: i.id })))
        }
        board={STATES.map((key) => ({ key, label: t(`exams.state.${key}`) }))}
        dateHeader={t('wsTests.col.opens')}
        calendarNote={t('wsTests.calendarOpens')}
        classesLinked
        folders={folders}
        rowActions={menu}
      />
      {moving && (
        <MoveDialog
          picked={[moving]}
          actions={folders}
          onDone={() => undefined}
          onClose={() => setMoving(null)}
        />
      )}
      {editing && (
        <EditWindowDialog
          schoolId={editing.schoolId}
          exam={editing.exam}
          onClose={() => setEditing(null)}
        />
      )}
      {copying && (
        <DuplicateExamDialog
          schoolId={copying.schoolId}
          exam={copying.exam}
          onClose={() => setCopying(null)}
          onDone={(id) => onOpen(copying.schoolId, id)}
        />
      )}
    </>
  );
}
