import { PROMPT_KEYS, type PromptKey } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { asVisitor } from '../lib/tenant';
import { cached, forget } from '../platform/cache';
import { PROMPT_VERSION, type PromptOverrides } from './prompt';

/**
 * The published prompt overrides (decision 0021), read with a short cache.
 * `tag` is recorded with each answer's usage: PROMPT_VERSION alone when
 * nothing is overridden, else with a short hash of which versions are live,
 * so evals and costs can tell prompt sets apart.
 */

const KEY = 'platform-prompts';
const TTL_MS = 30_000;

export interface PublishedPrompts {
  overrides: PromptOverrides;
  tag: string;
}

const known = new Set<string>(PROMPT_KEYS);

export async function promptTag(versions: { key: string; version: number }[]): Promise<string> {
  if (versions.length === 0) return PROMPT_VERSION;
  const text = versions
    .map((v) => `${v.key}:${v.version}`)
    .sort()
    .join(',');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = [...new Uint8Array(digest).slice(0, 4)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${PROMPT_VERSION}+${hex}`;
}

export function publishedPrompts(c: Context<AppEnv>): Promise<PublishedPrompts> {
  return cached(KEY, TTL_MS, () =>
    asVisitor(c, async (db) => {
      const rows = (
        await db.query
          .selectFrom('prompt_versions')
          .select(['key', 'version', 'body'])
          .where('status', '=', 'published')
          .execute()
      ).filter((r) => known.has(r.key));
      const overrides: PromptOverrides = {};
      for (const r of rows) overrides[r.key as PromptKey] = r.body;
      return { overrides, tag: await promptTag(rows) };
    }),
  );
}

export const forgetPrompts = () => forget(KEY);
