import {
  ADMIN_FIGURE_PATH,
  FIGURE_MAX_BYTES,
  FIGURE_TYPES,
  QuestionStatsQuery,
  QuestionTableParams,
  QuestionTableQuery,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { updateQuestion } from '../lib/bank-store';
import { questionStats } from '../lib/question-stats';
import { tablePage, tableRow } from '../lib/question-table';
import { sniffImage } from '../lib/sniff-image';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The operators' question table (Admin > Libraries > Question table): a page
 * of a collection's questions with gap filters, one question, and replacing
 * or removing a question's figure. A new figure (cropped in the browser) is
 * the request body; it goes to the public question-figures bucket and is
 * served by routes/static.ts like the figures moved from the old app. The
 * old file is kept: printed papers and online exams may still show it.
 */

const OPERATOR = ['operator'] as const;
const EXTENSION: Record<(typeof FIGURE_TYPES)[number], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};
const TOO_BIG = () => new ApiError(413, 'figure_size', 'Use an image under 3 MB.');
const BAD_TYPE = () => new ApiError(415, 'figure_type', 'Use a PNG, JPEG or WebP image.');

export const questionTableRoutes = new Hono<AppEnv>()
  .get(routes.questionTable.path, validate('query', QuestionTableQuery), async (c) => {
    const filters = c.req.valid('query');
    const page = await asPlatform(c, OPERATOR, (db) => tablePage(db, filters));
    return c.json(routes.questionTable.response.parse(page));
  })

  .get(routes.questionStats.path, validate('query', QuestionStatsQuery), async (c) => {
    const { collectionId } = c.req.valid('query');
    const stats = await asPlatform(c, OPERATOR, (db) => questionStats(db, collectionId));
    return c.json(routes.questionStats.response.parse(stats));
  })

  .get(routes.questionTableRow.path, validate('param', QuestionTableParams), async (c) => {
    const { questionId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) => tableRow(db, questionId));
    return c.json(routes.questionTableRow.response.parse({ row }));
  })

  .post(
    ADMIN_FIGURE_PATH,
    // Exempt from the app-wide 64 KB limit (app.ts); this is the figure's own.
    bodyLimit({ maxSize: FIGURE_MAX_BYTES, onError: (c) => errorResponse(c, TOO_BIG()) }),
    validate('param', QuestionTableParams),
    async (c) => {
      const { questionId } = c.req.valid('param');
      const type = c.req.header('content-type')?.split(';')[0]?.trim() ?? '';
      if (!(FIGURE_TYPES as readonly string[]).includes(type)) throw BAD_TYPE();
      if (Number(c.req.header('content-length') ?? 0) > FIGURE_MAX_BYTES) throw TOO_BIG();
      const row = await asPlatform(c, OPERATOR, async (db) => {
        await tableRow(db, questionId);
        const bytes = new Uint8Array(await c.req.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > FIGURE_MAX_BYTES) throw TOO_BIG();
        const sniffed = sniffImage(bytes);
        if (sniffed !== type) throw BAD_TYPE();
        const key = `edited/${questionId}/${crypto.randomUUID()}.${EXTENSION[sniffed]}`;
        await c.env.FILES.put(`question-figures/${key}`, bytes, {
          httpMetadata: { contentType: sniffed },
        });
        await updateQuestion(db, questionId, { figureUrl: `/files/question-figures/${key}` });
        return tableRow(db, questionId);
      });
      return c.json(routes.questionTableRow.response.parse({ row }));
    },
  )

  .delete(routes.removeQuestionFigure.path, validate('param', QuestionTableParams), async (c) => {
    const { questionId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, async (db) => {
      await tableRow(db, questionId);
      await updateQuestion(db, questionId, { figureUrl: null });
      return tableRow(db, questionId);
    });
    return c.json(routes.questionTableRow.response.parse({ row }));
  });
