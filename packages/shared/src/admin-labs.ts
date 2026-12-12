import * as z from 'zod';
import { AgentToolName } from './ai-agent';
import type { RouteSpec } from './contract';
import { BankQuestion } from './question-bank';

/**
 * Admin labs for KiwiTeach operators: the LaTeX check over a chapter, the
 * DB assistant (fixed read-only tools, never free-form SQL), the database
 * map on the architecture page, and the platform AI skills catalog.
 */

const Ok = z.object({ ok: z.literal(true) });

// LaTeX lab: a chapter's questions, page by page, for the browser to render and check.
export const LabQuestionsQuery = z.object({
  chapterId: z.string().min(1).max(64),
  cursor: z.string().max(512).optional(),
});
export const LabQuestionsResponse = z.object({
  questions: z.array(BankQuestion),
  total: z.number(),
  nextCursor: z.string().nullable(),
});
export const LAB_QUESTIONS_PAGE = 200;

// DB assistant.
export const DB_ASSISTANT_TOOLS = [
  'school_counts',
  'signups_over_time',
  'question_bank_stats',
  'ai_usage',
  'recent_errors',
] as const;
export const DbAssistantTool = z.enum(DB_ASSISTANT_TOOLS);
export type DbAssistantTool = z.infer<typeof DbAssistantTool>;

export const DbAssistantTurn = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(4000),
});
export const DbAssistantBody = z.strictObject({
  question: z.string().trim().min(1).max(1000),
  /** Earlier turns of this conversation, oldest first; the browser keeps them. */
  history: z.array(DbAssistantTurn).max(12).default([]),
});
export const DbAssistantStep = z.object({
  tool: DbAssistantTool,
  args: z.record(z.string(), z.unknown()),
  /** Rows the tool returned (already limited), shown under the answer. */
  rows: z.array(z.record(z.string(), z.unknown())),
});
export type DbAssistantStep = z.infer<typeof DbAssistantStep>;
export const DbAssistantResponse = z.object({
  answer: z.string(),
  steps: z.array(DbAssistantStep),
  costMicros: z.number(),
});
export const DbAssistantInfoResponse = z.object({
  tools: z.array(z.object({ name: DbAssistantTool, description: z.string() })),
});

// Database map, read from packages/db's table list and guard rules.
export const DbAccess = z.enum(['school', 'user', 'shared', 'platform', 'unreachable']);
export const DbMapResponse = z.object({
  tables: z.array(
    z.object({
      name: z.string(),
      columns: z.array(z.string()),
      access: DbAccess,
      operatorReads: z.boolean(),
    }),
  ),
});

// Platform skills catalog. Tools are the chat agent's own (ai-agent.ts).

export const PlatformSkill = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  instructions: z.string(),
  tools: z.array(z.string()),
  enabled: z.boolean(),
  updatedAt: z.number(),
});
export type PlatformSkill = z.infer<typeof PlatformSkill>;

export const PlatformSkillBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).default(''),
  instructions: z.string().trim().min(1).max(4000),
  tools: z.array(AgentToolName).max(AgentToolName.options.length).default([]),
  enabled: z.boolean().default(true),
});
export type PlatformSkillBody = z.input<typeof PlatformSkillBody>;
export const PlatformSkillParams = z.object({ platformSkillId: z.uuid() });

export const BuiltInSkill = z.object({ key: z.string(), instructions: z.string() });
export const PlatformSkillsAdminResponse = z.object({
  skills: z.array(PlatformSkill),
  builtIns: z.array(BuiltInSkill),
});
export const PlatformSkillResponse = z.object({ skill: PlatformSkill });

/** What a teacher sees in the catalog. */
export const CatalogSkill = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  tools: z.array(z.string()),
  installed: z.boolean(),
});
export const CatalogSkillsResponse = z.object({ skills: z.array(CatalogSkill) });

export const adminLabRoutes = {
  labQuestions: {
    method: 'GET',
    path: '/api/admin/labs/questions',
    query: LabQuestionsQuery,
    response: LabQuestionsResponse,
  },
  dbAssistantInfo: {
    method: 'GET',
    path: '/api/admin/labs/db-assistant',
    response: DbAssistantInfoResponse,
  },
  dbAssistantAsk: {
    method: 'POST',
    path: '/api/admin/labs/db-assistant',
    body: DbAssistantBody,
    response: DbAssistantResponse,
  },
  dbMap: { method: 'GET', path: '/api/admin/labs/db-map', response: DbMapResponse },
  platformSkillsAdmin: {
    method: 'GET',
    path: '/api/admin/platform-skills',
    response: PlatformSkillsAdminResponse,
  },
  createPlatformSkill: {
    method: 'POST',
    path: '/api/admin/platform-skills',
    body: PlatformSkillBody,
    response: PlatformSkillResponse,
  },
  updatePlatformSkill: {
    method: 'PATCH',
    path: '/api/admin/platform-skills/:platformSkillId',
    body: PlatformSkillBody,
    response: PlatformSkillResponse,
  },
  deletePlatformSkill: {
    method: 'DELETE',
    path: '/api/admin/platform-skills/:platformSkillId',
    response: Ok,
  },
  catalogSkills: { method: 'GET', path: '/api/ai/skill-catalog', response: CatalogSkillsResponse },
  installCatalogSkill: {
    method: 'POST',
    path: '/api/ai/skill-catalog/:platformSkillId/install',
    response: z.object({
      skill: z.object({
        id: z.string(),
        name: z.string(),
        instructions: z.string(),
        updatedAt: z.number(),
      }),
    }),
  },
} as const satisfies Record<string, RouteSpec>;
