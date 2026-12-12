import type { TenantDb } from '@kiwiteach/db';
import { FIGURE_SOURCES, type FigureJob } from '@kiwiteach/shared';
import { readConfig } from '../config';
import type { Bindings } from '../env';
import type { RunnerState } from '../jobs/runner';
import { dohResolver } from '../mcp/url-guard';
import { type FigureCursor, type ImportDeps, importChunk } from './run';

/**
 * The figure copy job on the JobRunner Durable Object: one chunk per alarm.
 * The cursor (table, last row id) travels in the task, so a run picks up
 * where the last chunk stopped; a new run starts from the top, and finds
 * copied rows already rewritten and broken ones already logged.
 */

export const FIGURE_JOB = 'figures.import';

export interface FigureTask {
  kind: 'figures';
  userId: string;
  retryBroken: boolean;
  cursor: FigureCursor;
}

/** Hosts whose addresses are ours: the app's own host and its www twin. */
export function ownHosts(env: Bindings): string[] {
  const host = new URL(readConfig(env).appOrigin).hostname.toLowerCase();
  const bare = host.replace(/^www\./, '');
  return [...new Set([host, bare])];
}

export function figureDeps(env: Bindings): ImportDeps {
  return {
    files: env.FILES,
    fetcher: (input, init) => fetch(input, init),
    resolve: dohResolver((input, init) => fetch(input, init)),
    ownHosts: ownHosts(env),
    origin: readConfig(env).appOrigin,
  };
}

export async function runFigureStep(env: Bindings, db: TenantDb, task: FigureTask) {
  const out = await importChunk(db, figureDeps(env), task.cursor, task.retryBroken);
  const next: FigureTask | undefined = out.next ? { ...task, cursor: out.next } : undefined;
  return {
    status: out.next ? ('running' as const) : ('done' as const),
    done: out.copied,
    found: out.broken,
    remaining: null,
    ...(next && { task: next }),
  };
}

export function toFigureJob(s: RunnerState | null): FigureJob | null {
  if (s?.task.kind !== 'figures') return null;
  return {
    status: s.status,
    copied: s.done,
    broken: s.found,
    source: s.status === 'running' ? (FIGURE_SOURCES[s.task.cursor.source] ?? null) : null,
    error: s.error,
    startedAt: s.startedAt,
    updatedAt: s.updatedAt,
  };
}
