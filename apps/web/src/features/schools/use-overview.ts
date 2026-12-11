import { routes, type SchoolClass } from '@kiwiteach/shared';
import { useQueries } from '@tanstack/react-query';
import { api } from '../../lib/api';

type SchoolRef = { id: string; name: string };
export type OverviewClass = SchoolClass & { schoolId: string; schoolName: string };

/**
 * Everything the overview counts, across every school where you teach. The
 * query keys match the sections' own hooks, so opening a section reuses them.
 */
export function useOverviewData(schools: SchoolRef[]) {
  const classes = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['classes', s.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classes, { params: { schoolId: s.id }, signal }),
    })),
  });
  const tests = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['class-tests', s.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classTests, { params: { schoolId: s.id }, signal }),
    })),
  });
  const exams = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['online-exams', s.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.onlineExams, { params: { schoolId: s.id }, signal }),
    })),
  });
  const rosters = useQueries({
    queries: schools.map((s) => ({
      queryKey: ['roster', s.id, null, ''],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.students, { params: { schoolId: s.id }, query: {}, signal }),
    })),
  });

  const now = Date.now() / 1000;
  const allClasses: OverviewClass[] = schools.flatMap((s, i) =>
    (classes[i]?.data?.classes ?? []).map((c) => ({ ...c, schoolId: s.id, schoolName: s.name })),
  );
  const paper = tests.reduce((n, q) => n + (q.data?.tests.length ?? 0), 0);
  const examList = exams.flatMap((q) => q.data?.exams ?? []);
  const rosterLoaded = rosters.length > 0 && rosters.every((q) => q.data);
  const students = rosterLoaded
    ? rosters.reduce((n, q) => n + (q.data?.students.length ?? 0), 0)
    : null;

  return {
    classes: allClasses,
    classesBySchool: new Map(schools.map((s, i) => [s.id, classes[i]?.data?.classes.length ?? 0])),
    stats: {
      total: paper + examList.length,
      paper,
      online: examList.length,
      scheduled: examList.filter((e) => e.opensAt > now).length,
      // The new app saves tests as soon as they are made: there are no drafts.
      draft: 0,
      students: schools.length === 0 ? 0 : students,
    },
  };
}
