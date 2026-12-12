import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';

/** The teacher's saved AI outputs in a school (slide decks, mind maps, charts). */
export function useSavedOutputs(schoolId: string) {
  return useQuery({
    queryKey: ['ai-outputs', schoolId],
    queryFn: ({ signal }) => api(routes.savedOutputs, { params: { schoolId }, signal }),
  });
}

export function useSavedOutput(schoolId: string, outputId: string | null) {
  return useQuery({
    queryKey: ['ai-outputs', schoolId, outputId],
    enabled: outputId !== null,
    queryFn: ({ signal }) =>
      api(routes.savedOutput, { params: { schoolId, outputId: outputId ?? '' }, signal }),
  });
}

export function useUpdateSaved(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { outputId: string; title?: string; body?: string }) =>
      api(routes.updateSavedOutput, {
        params: { schoolId, outputId: v.outputId },
        body: { title: v.title, body: v.body },
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['ai-outputs', schoolId] }),
  });
}

export function useDeleteSaved(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (outputId: string) =>
      api(routes.deleteSavedOutput, { params: { schoolId, outputId } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['ai-outputs', schoolId] }),
  });
}
