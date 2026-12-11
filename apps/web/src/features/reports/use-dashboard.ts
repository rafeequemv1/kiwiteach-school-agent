import { routes } from '@kiwiteach/shared';
import { useQueries } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { CampusInput } from './merit';

type SchoolRef = { id: string; name: string };

/**
 * The reports dashboard's data across every school where you teach: classes,
 * the roster, and each class's online test report. Query keys match the
 * students and class report hooks, so their caches are shared.
 */
export function useDashboardData(schools: SchoolRef[]) {
  const classes = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['classes', s.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classes, { params: { schoolId: s.id }, signal }),
    })),
  });
  const rosters = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['roster', s.id, null, ''],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.students, { params: { schoolId: s.id }, query: {}, signal }),
    })),
  });
  const pairs = schools.flatMap((s, i) =>
    (classes[i]?.data?.classes ?? []).map((c) => ({ schoolId: s.id, classId: c.id })),
  );
  const reports = useQueries({
    queries: pairs.map((p) => ({
      queryKey: ['class-report', p.schoolId, p.classId],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classReport, { params: p, signal }),
    })),
  });

  const all = [...classes, ...rosters, ...reports];
  const campuses: CampusInput[] = schools.map((s, i) => ({
    id: s.id,
    name: s.name,
    classes: classes[i]?.data?.classes ?? [],
    roster: rosters[i]?.data?.students ?? [],
    reports: reports.flatMap((q, j) => (q.data && pairs[j]?.schoolId === s.id ? [q.data] : [])),
  }));

  return {
    campuses,
    isPending: all.some((q) => q.isPending),
    isError: all.some((q) => q.isError),
    truncated: rosters.some((q) => q.data?.truncated),
    refetch: () => {
      for (const q of all) if (q.isError) void q.refetch();
    },
  };
}
