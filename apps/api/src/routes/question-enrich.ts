import type { TenantDb } from '@kiwiteach/db';
import { EnrichLogQuery, EnrichPreviewBody, type EnrichScope, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { previewEnrich } from '../lib/question-enrich';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Bulk AI enrichment for operators: a dry run (counts of blank fields and the
 * model's fills for a few questions, nothing saved) and the log of what runs
 * wrote. The run itself is a background job (routes/admin-bg-jobs.ts).
 */

const OPERATOR = ['operator'] as const;

export const questionEnrichRoutes = new Hono<AppEnv>()
  .post(routes.enrichPreview.path, validate('json', EnrichPreviewBody), async (c) => {
    const body = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      await checkScope(db, body.scope);
      return previewEnrich(c, db, body);
    });
    return c.json(routes.enrichPreview.response.parse(result));
  })

  .get(routes.enrichLog.path, validate('query', EnrichLogQuery), async (c) => {
    const { jobId, limit } = c.req.valid('query');
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('question_enrich_log as l')
        .innerJoin('question_bank_neet as q', 'q.id', 'l.question_id')
        .select([
          'l.run_id',
          'l.question_id',
          'q.question_text',
          'l.field',
          'l.value',
          'l.created_at',
        ])
        .where('l.job_id', '=', jobId)
        .orderBy('l.created_at', 'desc')
        .orderBy('l.id')
        .limit(limit)
        .execute(),
    );
    const entries = rows.map((r) => ({
      runId: r.run_id,
      questionId: r.question_id,
      questionText: r.question_text.slice(0, 200),
      field: r.field,
      value: r.value === null ? null : r.value.slice(0, 2000),
      createdAt: r.created_at,
    }));
    return c.json(routes.enrichLog.response.parse({ entries }));
  });

/** 404 unless the chapter or collection exists. */
export async function checkScope(db: TenantDb, scope: EnrichScope) {
  const found =
    'chapterId' in scope
      ? await db.query
          .selectFrom('chapters')
          .select('id')
          .where('id', '=', scope.chapterId)
          .executeTakeFirst()
      : await db.query
          .selectFrom('knowledge_bases')
          .select('id')
          .where('id', '=', scope.collectionId)
          .executeTakeFirst();
  if (!found) {
    throw new ApiError(404, 'chapter_not_found', 'That chapter or collection does not exist.');
  }
}
