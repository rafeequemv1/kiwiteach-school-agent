import type { EmbeddingSource, TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import { embedder } from '../ai/embed';
import type { AppEnv } from '../env';
import { errorFields, log } from '../log';
import { embedAndStore, forgetEmbeddings, questionsToEmbed } from './embeddings';

/**
 * After an operator edits or adds questions: drop their old embeddings and
 * embed them again. Never fails the edit; if AI is unavailable the backfill
 * embeds them later.
 */
export async function reembed(
  c: Context<AppEnv>,
  db: TenantDb,
  source: EmbeddingSource,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  try {
    await forgetEmbeddings(db, source, ids).execute();
    const rows = await questionsToEmbed(db, source, { ids });
    await embedAndStore(
      db,
      embedder(c.env),
      c.var.config.aiPlatformMonthlyLimitMicros,
      source,
      rows,
    );
  } catch (err) {
    log('error', 'reembed_failed', { ...errorFields(err), requestId: c.var.requestId });
  }
}
