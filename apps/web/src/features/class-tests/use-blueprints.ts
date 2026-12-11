import { type BlueprintBody, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Exam blueprints: listed for teachers, managed by operators. */

export function useBlueprints() {
  return useQuery({
    queryKey: ['blueprints'],
    queryFn: ({ signal }) => api(routes.blueprints, { signal }),
    staleTime: 5 * 60_000,
  });
}

export function useExpandBlueprint(schoolId: string) {
  return useMutation({
    mutationFn: (v: { blueprintId: string; collectionId: string }) =>
      api(routes.expandBlueprint, {
        params: { schoolId, blueprintId: v.blueprintId },
        body: { collectionId: v.collectionId },
      }),
  });
}

export function useChapterTopics(schoolId: string, chapterId: string | null) {
  return useQuery({
    queryKey: ['chapter-topics', schoolId, chapterId],
    enabled: chapterId !== null,
    queryFn: ({ signal }) =>
      api(routes.chapterTopics, { params: { schoolId, chapterId: chapterId ?? '' }, signal }),
    staleTime: 5 * 60_000,
  });
}

type Body = z.input<typeof BlueprintBody>;

export function useBlueprintAdmin() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['blueprints'] });
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: Body }) =>
      id
        ? api(routes.updateBlueprint, { params: { blueprintId: id }, body })
        : api(routes.createBlueprint, { body }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (blueprintId: string) => api(routes.deleteBlueprint, { params: { blueprintId } }),
    onSuccess: refresh,
  });
  return { save, remove };
}
