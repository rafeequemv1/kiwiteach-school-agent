import { can, examRunning, type Role } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { TestExplorer } from '../class-tests/explorer/explorer';
import type { ExplorerItem } from '../class-tests/explorer/types';
import { type ExamState, examState } from './exam-state';
import { useAllOnlineExams, useDeleteSchoolExam } from './use-online-exams';

const STATES: ExamState[] = ['upcoming', 'live', 'closed'];

/** Every school's online tests in the old app's explorer, latest opening first. */
export function ExamList({
  schools,
  onOpen,
  onNew,
}: {
  schools: { id: string; name: string; role: Role }[];
  onOpen: (schoolId: string, examId: string) => void;
  onNew: (schoolId: string) => void;
}) {
  const queries = useAllOnlineExams(schools.map((s) => s.id));
  const del = useDeleteSchoolExam();
  const admins = new Set(schools.filter((s) => can(s.role, 'members.manage')).map((s) => s.id));
  const running = new Set<string>();
  const items: ExplorerItem[] = queries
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
        };
      }),
    )
    .sort((a, b) => b.date - a.date);
  const status = queries.some((q) => q.isError)
    ? 'error'
    : queries.some((q) => q.isPending)
      ? 'pending'
      : 'success';

  return (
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
      canDelete={(item) => admins.has(item.schoolId) && !running.has(item.id)}
      deleteDenied={t('exams.cannotDelete')}
      onDelete={(picked) =>
        Promise.all(picked.map((i) => del.mutateAsync({ schoolId: i.schoolId, examId: i.id })))
      }
      board={STATES.map((key) => ({ key, label: t(`exams.state.${key}`) }))}
      dateHeader={t('wsTests.col.opens')}
      calendarNote={t('wsTests.calendarOpens')}
      classesLinked
    />
  );
}
