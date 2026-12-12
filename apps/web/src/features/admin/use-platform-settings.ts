import { type AI_MODEL_SLOTS, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Admin: AI models and the platform audit (decision 0021). */

function useChange<V, R>(call: (v: V) => Promise<R>, keys: unknown[][]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    },
  });
}

const AUDIT = ['platform-audit'];

export function useAiModels() {
  return useQuery({
    queryKey: ['admin-ai-models'],
    queryFn: ({ signal }) => api(routes.adminAiModels, { signal }),
  });
}

export const useSetAiModel = () =>
  useChange(
    (body: { slot: (typeof AI_MODEL_SLOTS)[number]; model: string | null }) =>
      api(routes.setAiModel, { body }),
    [['admin-ai-models'], AUDIT],
  );

export function usePlatformAudit() {
  return useQuery({
    queryKey: AUDIT,
    queryFn: ({ signal }) => api(routes.platformAudit, { signal }),
  });
}
