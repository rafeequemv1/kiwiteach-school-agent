import { t } from '../../i18n';
import { TestExplorer } from './explorer/explorer';
import type { ExplorerItem } from './explorer/types';
import { useAllClassTests, useDeleteSchoolTest } from './use-class-tests';

export const shortDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** Every school's class tests in the old app's explorer, newest change first. */
export function TestList({
  schools,
  onOpen,
  onNew,
}: {
  schools: { id: string; name: string }[];
  onOpen: (schoolId: string, testId: string) => void;
  onNew: (schoolId: string) => void;
}) {
  const queries = useAllClassTests(schools.map((s) => s.id));
  const del = useDeleteSchoolTest();
  const items: ExplorerItem[] = queries
    .flatMap((q, i) =>
      (q.data?.tests ?? []).map((test) => ({
        updatedAt: test.updatedAt,
        item: {
          id: test.id,
          schoolId: schools[i]?.id ?? '',
          name: test.name,
          classIds: null,
          questionCount: test.questionCount,
          status: 'ready',
          statusLabel: t('wsTests.ready'),
          date: test.createdAt,
        },
      })),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((x) => x.item);
  const status = queries.some((q) => q.isError)
    ? 'error'
    : queries.some((q) => q.isPending)
      ? 'pending'
      : 'success';

  return (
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
      board={null}
      dateHeader={t('wsTests.col.created')}
      calendarNote={t('wsTests.calendarCreated')}
      classesLinked={false}
    />
  );
}
