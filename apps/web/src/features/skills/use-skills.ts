import { routes, type SkillBody } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The teacher's own AI chat skills and memory notes. */

function useChange<V, R>(call: (v: V) => Promise<R>, key: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => void client.invalidateQueries({ queryKey: [key] }),
  });
}

export function useSkills() {
  return useQuery({
    queryKey: ['ai-skills'],
    queryFn: ({ signal }) => api(routes.skills, { signal }),
  });
}

export const useCreateSkill = () =>
  useChange((body: SkillBody) => api(routes.createSkill, { body }), 'ai-skills');

export const useUpdateSkill = () =>
  useChange(
    (v: { skillId: string; body: SkillBody }) =>
      api(routes.updateSkill, { params: { skillId: v.skillId }, body: v.body }),
    'ai-skills',
  );

export const useDeleteSkill = () =>
  useChange((skillId: string) => api(routes.deleteSkill, { params: { skillId } }), 'ai-skills');

export function useMemories() {
  return useQuery({
    queryKey: ['ai-memories'],
    queryFn: ({ signal }) => api(routes.memories, { signal }),
  });
}

export const useAddMemory = () =>
  useChange((content: string) => api(routes.addMemory, { body: { content } }), 'ai-memories');

export const useDeleteMemory = () =>
  useChange(
    (memoryId: number) => api(routes.deleteMemory, { params: { memoryId: String(memoryId) } }),
    'ai-memories',
  );

/** Platform skills a teacher can install (Admin → Skills catalog). */
export function useSkillCatalog() {
  return useQuery({
    queryKey: ['ai-skill-catalog'],
    queryFn: ({ signal }) => api(routes.catalogSkills, { signal }),
  });
}

export function useInstallSkill() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (platformSkillId: string) =>
      api(routes.installCatalogSkill, { params: { platformSkillId } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['ai-skills'] });
      void client.invalidateQueries({ queryKey: ['ai-skill-catalog'] });
    },
  });
}
