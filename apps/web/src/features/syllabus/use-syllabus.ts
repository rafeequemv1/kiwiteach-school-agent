import { type Exclusion, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** A school's syllabus exclusions, and the topics of one chapter. */

export function useExclusions(schoolId: string) {
  return useQuery({
    queryKey: ['exclusions', schoolId],
    queryFn: ({ signal }) => api(routes.exclusions, { params: { schoolId }, signal }),
  });
}

export function useChapterTopics(schoolId: string, chapterId: string) {
  return useQuery({
    queryKey: ['chapter-topics', schoolId, chapterId],
    queryFn: ({ signal }) =>
      api(routes.syllabusTopics, { params: { schoolId, chapterId }, signal }),
    staleTime: 5 * 60_000,
  });
}

/** Turns one exclusion on or off; the list updates at once. */
export function useToggleExclusion(schoolId: string) {
  const client = useQueryClient();
  const key = ['exclusions', schoolId];
  return useMutation({
    mutationFn: async (
      change:
        | { kind: 'exclude'; classId: string | null; chapterId: string; topic: string | null }
        | { kind: 'include'; exclusion: Exclusion },
    ) => {
      if (change.kind === 'include') {
        await api(routes.include, {
          params: { schoolId, exclusionId: change.exclusion.id },
        });
        return null;
      }
      const { kind: _, ...body } = change;
      return (await api(routes.exclude, { params: { schoolId }, body })).exclusion;
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** The exclusion matching this scope, chapter and topic exactly, if any. */
export function findExclusion(
  list: Exclusion[],
  classId: string | null,
  chapterId: string,
  topic: string | null,
) {
  return list.find((e) => e.classId === classId && e.chapterId === chapterId && e.topic === topic);
}
