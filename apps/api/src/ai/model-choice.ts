import type { AiModelSlot } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type * as z from 'zod';
import type { AppEnv } from '../env';
import { asVisitor } from '../lib/tenant';
import { cached, forget } from '../platform/cache';
import { fallbackModel, PRICES, TOOL_MODELS } from './model';

/**
 * The Workers AI model operators chose for each job (decision 0021): 'chat'
 * for answers and tools, 'assist' for chat summaries and content
 * suggestions. Read with a short cache; no choice means AI_CHAT_MODEL, then
 * the default in code.
 */

type Slot = z.infer<typeof AiModelSlot>;

const KEY = 'platform-ai-models';
const TTL_MS = 30_000;

/** Models an operator may choose for a slot: priced ones, and for the chat only tool callers. */
export function allowedFor(slot: Slot, model: string): boolean {
  if (model === 'demo' || !(model in PRICES)) return false;
  return slot === 'assist' || TOOL_MODELS.has(model);
}

export function modelOptions() {
  return Object.entries(PRICES)
    .filter(([id]) => id !== 'demo')
    .map(([id, p]) => ({
      id,
      inputMicros: p.input,
      outputMicros: p.output,
      tools: TOOL_MODELS.has(id),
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
  return chosen && allowedFor(slot, chosen) ? chosen : fallbackModel(c.env);
}

export const forgetModels = () => forget(KEY);
