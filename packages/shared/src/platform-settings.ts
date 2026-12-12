import * as z from 'zod';
import { ANSWER_FORMATS } from './ai-formats';
import type { RouteSpec } from './contract';

/**
 * KiwiTeach's own settings, changed by operators in Admin (decision 0021):
 * the platform branding, the AI models and the AI chat's prompt overrides.
 */

const Ok = z.object({ ok: z.literal(true) });

/** The app's built-in branding, used until an operator saves their own. */
export const DEFAULT_PLATFORM_BRANDING = {
  name: 'KiwiTeach',
  tagline: 'AI lesson plans, tests & feedback',
  supportEmail: 'support@kiwiteach.com',
  primaryColor: '#6366f1',
  accentColor: '#4f46e5',
} as const;

const Hex = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/);

export const PlatformBranding = z.object({
  name: z.string(),
  tagline: z.string().nullable(),
  supportEmail: z.string().nullable(),
  primaryColor: z.string(),
  accentColor: z.string(),
  /** Changes when the logo does; null when there is none. */
  logoVersion: z.string().nullable(),
});

export const PlatformBrandingBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(120).nullable(),
  supportEmail: z.string().trim().toLowerCase().max(254).pipe(z.email()).nullable(),
  primaryColor: Hex,
  accentColor: Hex,
});

export const PLATFORM_LOGO_PATH = '/api/admin/platform/branding/logo';
export const PUBLIC_PLATFORM_LOGO_PATH = '/api/public/platform-branding/logo';

/**
 * The jobs an operator picks a model for: 'chat' streams teaching answers,
 * 'agent' runs the School Agent's tool loop, 'assist' does the small jobs.
 */
export const AI_MODEL_SLOTS = ['chat', 'agent', 'assist'] as const;
export const AiModelSlot = z.enum(AI_MODEL_SLOTS);

export const AiModelsResponse = z.object({
  options: z.array(
    z.object({
      id: z.string(),
      /** Micro-dollars per million tokens. */
      inputMicros: z.number(),
      outputMicros: z.number(),
      /** Calls tools, so it can run the agent. */
      tools: z.boolean(),
      /** Streams plain answers, so it can run the chat. */
      streams: z.boolean(),
    }),
  ),
  slots: z.array(
    z.object({
      slot: AiModelSlot,
      /** The operator's choice; null uses the fallback. */
      chosen: z.string().nullable(),
      /** What runs now. */
      effective: z.string(),
      /** What runs with no choice: the env override, else this slot's default in code. */
      fallback: z.string(),
    }),
  ),
  /** The chat slot's fallback (kept for older clients; each slot has its own). */
  fallback: z.string(),
});

export const AiModelBody = z.strictObject({
  slot: AiModelSlot,
  model: z.string().trim().min(1).max(100).nullable(),
});

/**
 * The AI chat prompt sections operators may override: the parts of the
 * system prompt, and each skill's instructions. The safety rules are not
 * among them; they stay in code.
 */
export const PROMPT_KEYS = [
  'system',
  'agent',
  'grounding',
  'memory',
  'skill',
  ...ANSWER_FORMATS.filter((f) => f !== 'answer'),
] as const;
export const PromptKey = z.enum(PROMPT_KEYS);
export type PromptKey = z.infer<typeof PromptKey>;
export const PROMPT_MAX_CHARS = 4000;

const PromptVersionInfo = z.object({
  version: z.number(),
  body: z.string(),
  at: z.number(),
});

export const PromptsResponse = z.object({
  sections: z.array(
    z.object({
      key: PromptKey,
      defaultBody: z.string(),
      /** Appended after the section in code; cannot be changed here. */
      fixedRules: z.string().nullable(),
      published: PromptVersionInfo.nullable(),
      draft: PromptVersionInfo.nullable(),
    }),
  ),
  /** The prompt version recorded with each answer now. */
  tag: z.string(),
  maxChars: z.number(),
});

export const PromptParams = z.object({ key: PromptKey });
export const PromptDraftBody = z.strictObject({
  body: z.string().trim().min(1).max(PROMPT_MAX_CHARS),
});
export const PromptRevertBody = z.strictObject({
  /** An older version to publish again, or null for the built-in text. */
  version: z.number().int().min(1).nullable(),
});
export const PromptVersionResponse = z.object({ version: z.number() });

export const PromptHistoryResponse = z.object({
  versions: z.array(
    z.object({
      version: z.number(),
      status: z.enum(['draft', 'published', 'archived']),
      body: z.string(),
      createdAt: z.number(),
      publishedAt: z.number().nullable(),
      author: z.string().nullable(),
    }),
  ),
});

export const PromptPreviewQuery = z.object({
  format: z.enum(ANSWER_FORMATS).default('answer'),
  agent: z.enum(['0', '1']).default('0'),
  /** '1' shows the drafts in place of the published text. */
  drafts: z.enum(['0', '1']).default('0'),
});
export const PromptPreviewResponse = z.object({ prompt: z.string(), tag: z.string() });

export const PlatformAuditResponse = z.object({
  entries: z.array(
    z.object({
      id: z.number(),
      action: z.string(),
      target: z.string().nullable(),
      actorName: z.string().nullable(),
      createdAt: z.number(),
    }),
  ),
});

export const platformSettingsRoutes = {
  platformBranding: {
    method: 'GET',
    path: '/api/public/platform-branding',
    response: PlatformBranding,
  },
  setPlatformBranding: {
    method: 'PATCH',
    path: '/api/admin/platform/branding',
    body: PlatformBrandingBody,
    response: Ok,
  },
  removePlatformLogo: { method: 'DELETE', path: PLATFORM_LOGO_PATH, response: Ok },
  adminAiModels: {
    method: 'GET',
    path: '/api/admin/platform/ai-models',
    response: AiModelsResponse,
  },
  setAiModel: {
    method: 'PATCH',
    path: '/api/admin/platform/ai-models',
    body: AiModelBody,
    response: Ok,
  },
  adminPrompts: { method: 'GET', path: '/api/admin/platform/prompts', response: PromptsResponse },
  promptPreview: {
    method: 'GET',
    path: '/api/admin/platform/prompt-preview',
    query: PromptPreviewQuery,
    response: PromptPreviewResponse,
  },
  promptHistory: {
    method: 'GET',
    path: '/api/admin/platform/prompts/:key/history',
    response: PromptHistoryResponse,
  },
  savePromptDraft: {
    method: 'PATCH',
    path: '/api/admin/platform/prompts/:key/draft',
    body: PromptDraftBody,
    response: PromptVersionResponse,
  },
  discardPromptDraft: {
    method: 'DELETE',
    path: '/api/admin/platform/prompts/:key/draft',
    response: Ok,
  },
  publishPrompt: {
    method: 'POST',
    path: '/api/admin/platform/prompts/:key/publish',
    response: PromptVersionResponse,
  },
  revertPrompt: {
    method: 'POST',
    path: '/api/admin/platform/prompts/:key/revert',
    body: PromptRevertBody,
    response: Ok,
  },
  platformAudit: {
    method: 'GET',
    path: '/api/admin/platform/audit',
    response: PlatformAuditResponse,
  },
} as const satisfies Record<string, RouteSpec>;
