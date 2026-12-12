import { FigureIssuesQuery, routes, StartFigureJobBody } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { checkFigures } from '../figures/check';
import { FIGURE_JOB, figureDeps, toFigureJob } from '../figures/job';
import { cancelRunner, runnerStatus, startRunner } from '../jobs/start';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Copying question figures from outside websites into our R2 storage
 * (operators): the dry-run check, the background copy job (start, status,
 * cancel) and the log of figures that could not be copied.
 */

const OPERATOR = ['operator'] as const;
const PAGE_SIZE = 50;

export const adminFigureRoutes = new Hono<AppEnv>()
  .get(routes.figureCheck.path, async (c) => {
    const result = await asPlatform(c, OPERATOR, (db) => checkFigures(db, figureDeps(c.env)));
    return c.json(routes.figureCheck.response.parse(result));
  })

  .get(routes.figureIssues.path, validate('query', FigureIssuesQuery), async (c) => {
    const { source, page } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      let q = db.query.selectFrom('figure_import_issues');
      if (source) q = q.where('source', '=', source);
      const [rows, count] = await Promise.all([
        q
          .selectAll()
          .orderBy('updated_at', 'desc')
          .orderBy('id')
          .limit(PAGE_SIZE)
          .offset((page - 1) * PAGE_SIZE)
          .execute(),
        q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return {
        issues: rows.map((r) => ({
          id: r.id,
          source: r.source,
          rowId: r.row_id,
          field: r.field,
          url: r.url,
          host: r.host,
          reason: r.reason,
          detail: r.detail,
          updatedAt: r.updated_at,
        })),
        total: Number(count.n),
        page,
        pageSize: PAGE_SIZE,
      };
    });
    return c.json(routes.figureIssues.response.parse(result));
  })

  .post(routes.figureJobStart.path, validate('json', StartFigureJobBody), async (c) => {
    const { retryBroken } = c.req.valid('json');
    const userId = c.var.user.id;
    const state = await asPlatform(c, OPERATOR, async () => {
      // A cancelled or failed run is picked up where it stopped.
      const prev = await runnerStatus(c.env, FIGURE_JOB);
      const resume =
        prev?.task.kind === 'figures' && (prev.status === 'cancelled' || prev.status === 'failed')
          ? prev.task.cursor
          : { source: 0, after: '' };
      return startRunner(c.env, FIGURE_JOB, {
        kind: 'figures',
        userId,
        retryBroken,
        cursor: resume,
      });
    });
    return c.json(routes.figureJobStart.response.parse({ job: toFigureJob(state) }));
  })

  .get(routes.figureJob.path, async (c) => {
    const state = await asPlatform(c, OPERATOR, () => runnerStatus(c.env, FIGURE_JOB));
    return c.json(routes.figureJob.response.parse({ job: toFigureJob(state) }));
  })

  .post(routes.figureJobCancel.path, async (c) => {
    const state = await asPlatform(c, OPERATOR, () => cancelRunner(c.env, FIGURE_JOB));
    return c.json(routes.figureJobCancel.response.parse({ job: toFigureJob(state) }));
  });
