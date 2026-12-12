import { type PlatformSkillBody, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Admin labs: the DB assistant, the database map and the platform skills catalog. */

export function useDbAssistantInfo() {
  return useQuery({
    queryKey: ['db-assistant-info'],
    queryFn: ({ signal }) => api(routes.dbAssistantInfo, { signal }),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useAskDbAssistant() {
  return useMutation({
    mutationFn: (body: z.input<typeof routes.dbAssistantAsk.body>) =>
      api(routes.dbAssistantAsk, { body }),
  });
}

export function useDbMap() {
  return useQuery({
    queryKey: ['db-map'],
    queryFn: ({ signal }) => api(routes.dbMap, { signal }),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** One page of a chapter's live questions, for the LaTeX check. */
export const labQuestions = (chapterId: string, cursor?: string) =>
  api(routes.labQuestions, { query: { chapterId, cursor } });

const SKILLS = ['platform-skills'];

export function usePlatformSkills() {
  return useQuery({
    queryKey: SKILLS,
    queryFn: ({ signal }) => api(routes.platformSkillsAdmin, { signal }),
  });
}

export function usePlatformSkillAdmin() {
  const client = useQueryClient();
  const refresh = () => void client.invalidateQueries({ queryKey: SKILLS });
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: PlatformSkillBody }) =>
      id
        ? api(routes.updatePlatformSkill, { params: { platformSkillId: id }, body })
        : api(routes.createPlatformSkill, { body }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      api(routes.deletePlatformSkill, { params: { platformSkillId: id } }),
    onSuccess: refresh,
  });
  return { save, remove };
}
