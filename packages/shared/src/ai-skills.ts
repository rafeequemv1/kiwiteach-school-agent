import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Skills and memory for the teacher AI chat. Both belong to the signed-in
 * teacher, not to a school, so they follow the teacher into every school.
 */

const Ok = z.object({ ok: z.literal(true) });

export const MAX_SKILLS = 30;
export const MAX_MEMORIES = 30;

export const Skill = z.object({
  id: z.string(),
  name: z.string(),
  instructions: z.string(),
  updatedAt: z.number(),
});
export type Skill = z.infer<typeof Skill>;

export const SkillBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  instructions: z.string().trim().min(1).max(4000),
});
export type SkillBody = z.input<typeof SkillBody>;

export const SkillParams = z.object({ skillId: z.uuid() });
export const SkillsResponse = z.object({ skills: z.array(Skill) });
export const SkillResponse = z.object({ skill: Skill });

export const Memory = z.object({ id: z.number(), content: z.string(), createdAt: z.number() });
export type Memory = z.infer<typeof Memory>;

export const MemoryBody = z.strictObject({ content: z.string().trim().min(1).max(300) });
export const MemoryParams = z.object({ memoryId: z.coerce.number().int().positive() });
export const MemoriesResponse = z.object({ memories: z.array(Memory) });
export const MemoryResponse = z.object({ memory: Memory });

export const aiSkillRoutes = {
  skills: { method: 'GET', path: '/api/ai/skills', response: SkillsResponse },
  createSkill: { method: 'POST', path: '/api/ai/skills', body: SkillBody, response: SkillResponse },
  updateSkill: {
    method: 'PATCH',
    path: '/api/ai/skills/:skillId',
    body: SkillBody,
    response: SkillResponse,
  },
  deleteSkill: { method: 'DELETE', path: '/api/ai/skills/:skillId', response: Ok },
  memories: { method: 'GET', path: '/api/ai/memories', response: MemoriesResponse },
  addMemory: {
    method: 'POST',
    path: '/api/ai/memories',
    body: MemoryBody,
    response: MemoryResponse,
  },
  deleteMemory: { method: 'DELETE', path: '/api/ai/memories/:memoryId', response: Ok },
} as const satisfies Record<string, RouteSpec>;
