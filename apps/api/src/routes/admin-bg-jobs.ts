import { type BgJob, BgJobParams, enrichJobId, routes, StartBgJobBody } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import type { RunnerState } from '../jobs/runner';
import { cancelRunner, runnerStatus, startRunner } from '../jobs/start';
import { loadQualityChapter } from '../lib/quality-run';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { checkScope } from './question-enrich';

/**
 * Background runs of the embeddings backfill, the AI quality check and bulk
 * AI enrichment (done: questions visited; found: questions filled), for
 * operators (jobs/runner.ts). Starting one already running returns it.
 */

const OPERATOR = ['operator'] as const;

function toJob(s: RunnerState | null): BgJob | null {
  if (
    !s ||
    s.task.kind === 'gen' ||
    s.task.kind === 'purge' ||
    s.task.kind === 'forge' ||
    s.task.kind === 'figures'
  )
    return null;
  return {
    id: s.id,
    kind: s.task.kind,
    status: s.status,
    done: s.done,
    found: s.found,
    remaining: s.remaining,
    error: s.error,
    startedAt: s.startedAt,
    updatedAt: s.updatedAt,
  };
}

export const adminBgJobRoutes = new Hono<AppEnv>()
  .post(routes.bgJobStart.path, validate('json', StartBgJobBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const state = await asPlatform(c, OPERATOR, async (db) => {
      if (body.kind === 'embed') {
        return startRunner(c.env, `embed.${body.source}`, {
          kind: 'embed',
          source: body.source,
          userId,
        });
      }
      if (body.kind === 'enrich') {
        await checkScope(db, body.scope);
        const jobId = enrichJobId(body.scope);
        return startRunner(c.env, jobId, {
          kind: 'enrich',
          scope: body.scope,
          fields: body.fields,
          runId: crypto.randomUUID(),
          jobId,
          userId,
        });
      }
      await loadQualityChapter(db, body.chapterId);
      return startRunner(c.env, `quality.${body.chapterId}`, {
        kind: 'quality',
        chapterId: body.chapterId,
        since: body.since,
        userId,
      });
    });
    return c.json(routes.bgJobStart.response.parse({ job: toJob(state) }));
  })

  .get(routes.bgJob.path, validate('param', BgJobParams), async (c) => {
    const { jobId } = c.req.valid('param');
    const state = await asPlatform(c, OPERATOR, () => runnerStatus(c.env, jobId));
    return c.json(routes.bgJob.response.parse({ job: toJob(state) }));
  })

  .post(routes.bgJobCancel.path, validate('param', BgJobParams), async (c) => {
    const { jobId } = c.req.valid('param');
    const state = await asPlatform(c, OPERATOR, () => cancelRunner(c.env, jobId));
    return c.json(routes.bgJobCancel.response.parse({ job: toJob(state) }));
  });
