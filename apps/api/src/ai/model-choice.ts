import type { AiModelSlot } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type * as z from 'zod';
import type { AppEnv, Bindings } from '../env';
import { asVisitor } from '../lib/tenant';
import { cached, forget } from '../platform/cache';
import { fallbackModel, MODELS, PRICES, STREAM_MODELS, TOOL_MODELS } from './model';
import { isClaude } from './models';

/**
 * The model operators chose for each job (decisions 0021, 0025):
 * 'chat' streams teaching answers, 'agent' runs the School Agent's tool loop,
 * 'assist' writes chat summaries and content suggestions. Read with a short
 * cache; no choice means the env override, then the slot's default in code.
 */

type Slot = z.infer<typeof AiModelSlot>;

const KEY = 'platform-ai-models';
const TTL_MS = 30_000;

/** Models an operator may choose for a slot: priced ones; the agent's call tools, the chat's stream. */
export function allowedFor(slot: Slot, model: string): boolean {
  if (model === 'demo' || !(model in PRICES)) return false;
  if (slot === 'agent') return TOOL_MODELS.has(model);
  if (slot === 'chat') return STREAM_MODELS.has(model);
  return true;
}

/** Claude models need KiwiTeach's Claude key (the ANTHROPIC_API_KEY secret). */
export const hasKeyFor = (env: Bindings, model: string) =>
  !isClaude(model) || !!env.ANTHROPIC_API_KEY;

export function modelOptions(env: Bindings) {
  return Object.entries(PRICES)
    .filter(([id]) => id !== 'demo')
    .map(([id, p]) => ({
      id,
      name: MODELS[id]?.name ?? id,
      needsKey: !hasKeyFor(env, id),
      inputMicros: p.input,
      outputMicros: p.output,
      tools: TOOL_MODELS.has(id),
      streams: STREAM_MODELS.has(id),
    }));
}

export function chosenModels(c: Context<AppEnv>): Promise<Partial<Record<Slot, string>>> {
  return cached(KEY, TTL_MS, () =>
    asVisitor(c, async (db) => {
      const rows = await db.query
        .selectFrom('platform_ai_settings')
        .select(['slot', 'model'])
        .execute();
      return Object.fromEntries(rows.map((r) => [r.slot, r.model]));
    }),
  );
}

/** The model id to run for `slot`. A choice no longer allowed falls back. */
export async function modelFor(c: Context<AppEnv>, slot: Slot): Promise<string> {
  const chosen = (await chosenModels(c))[slot];
  return chosen && allowedFor(slot, chosen) && hasKeyFor(c.env, chosen)
    ? chosen
    : fallbackModel(c.env, slot);
}

export const forgetModels = () => forget(KEY);
