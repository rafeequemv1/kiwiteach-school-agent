import {
  PaperDraftParams,
  PyqBody,
  PyqFacetsQuery,
  PyqParams,
  PyqQuery,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { reembed } from '../lib/embed-refresh';
import { createPyq, editPyq, pyqFacets, pyqPage, readOne, toPyq } from '../lib/pyq-admin';
import { draftPapers, draftYearRows } from '../lib/pyq-drafts';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The past-year question manager for KiwiTeach operators (decision 0016):
 * browse an exam's papers by year and subject, correct a question, add one.
 * The reads and writes are in lib/pyq-admin.ts (the question store, decision
 * 0028); this file only checks roles, input and output.
 */

const OPERATOR = ['operator'] as const;
/** [year, paper id, question number]: keyset paging, newest year first. */
const Cursor = z.tuple([z.number().int(), z.string().max(64), z.number().int()]);

export const contentPyqRoutes = new Hono<AppEnv>()
  .get(routes.pyqFacets.path, validate('query', PyqFacetsQuery), async (c) => {
    const { exam } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, (db) => pyqFacets(db, exam));
    return c.json(routes.pyqFacets.response.parse(result));
  })

  .get(routes.pyqList.path, validate('query', PyqQuery), async (c) => {
    const { exam, year, subject, search, limit, cursor } = c.req.valid('query');
    const after = cursor === undefined ? null : decodeCursor(cursor, Cursor);
    const origin = new URL(c.req.url).origin;
    const { rows, total } = await asPlatform(c, OPERATOR, (db) =>
      pyqPage(db, { exam: exam ?? 'neet', year, subject, search, limit, after }),
    );
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    const nextCursor =
      rows.length > limit && last
        ? encodeCursor([last.year, last.paper_id, last.question_number])
        : null;
    return c.json(
      routes.pyqList.response.parse({
        questions: shown.map((r) => toPyq(r, origin)),
        total,
        nextCursor,
      }),
    );
  })

  .get(routes.paperDrafts.path, async (c) => {
    const papers = await asPlatform(c, OPERATOR, (db) => draftPapers(db));
    return c.json(routes.paperDrafts.response.parse({ papers }));
  })

  .get(routes.paperDraft.path, validate('param', PaperDraftParams), async (c) => {
    const { exam, year } = c.req.valid('param');
    const rows = await asPlatform(c, OPERATOR, (db) => draftYearRows(db, exam, year));
    return c.json(routes.paperDraft.response.parse(rows));
  })

  .post(routes.createPyq.path, validate('json', PyqBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const origin = new URL(c.req.url).origin;
    const question = await asPlatform(c, OPERATOR, async (main) => {
      const { db, id } = await createPyq(main, body, userId);
      await reembed(c, db, 'pyq', [id]);
      return readOne(db, id);
    });
    if (!question) throw new ApiError(500, 'internal', 'The question was not saved.');
    return c.json(routes.createPyq.response.parse({ question: toPyq(question, origin) }));
  })

  .patch(
    routes.editPyq.path,
    validate('param', PyqParams),
    validate('json', PyqBody),
    async (c) => {
      const { pyqId } = c.req.valid('param');
      const body = c.req.valid('json');
      const origin = new URL(c.req.url).origin;
      const question = await asPlatform(c, OPERATOR, async (main) => {
        const db = await editPyq(main, pyqId, body);
        await reembed(c, db, 'pyq', [pyqId]);
        return readOne(db, pyqId);
      });
      if (!question) throw new ApiError(404, 'pyq_not_found', 'Question not found.');
      return c.json(routes.editPyq.response.parse({ question: toPyq(question, origin) }));
    },
  );
