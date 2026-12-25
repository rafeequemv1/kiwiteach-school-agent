import * as z from 'zod';
import { SUPPORT_EMAIL } from './contact';
import type { RouteSpec } from './contract';

/**
 * KiwiTeach's own settings, changed by operators in Admin (decision 0021):
 * the AI models. The platform branding page was removed (decision 0026); the
 * app and emails use these built-in values.
 */

const Ok = z.object({ ok: z.literal(true) });

/** The app's built-in branding. */
export const DEFAULT_PLATFORM_BRANDING = {
  name: 'KiwiTeach',
  tagline: 'AI lesson plans, tests & feedback',
  supportEmail: SUPPORT_EMAIL,
  primaryColor: '#6366f1',
  accentColor: '#4f46e5',
} as const;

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
      name: z.string(),
      /** A Claude model while the server has no Claude API key: it cannot be chosen yet. */
      needsKey: z.boolean(),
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
  platformAudit: {
    method: 'GET',
    path: '/api/admin/platform/audit',
    response: PlatformAuditResponse,
  },
} as const satisfies Record<string, RouteSpec>;
