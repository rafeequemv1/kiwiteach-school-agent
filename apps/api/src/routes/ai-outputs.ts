import {
  ChartSpec,
  routes,
  SavedOutputParams,
  SaveOutputBody,
  SchoolParams,
  UpdateOutputBody,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  bodyOf,
  insertOutput,
  loadOutput,
  OUTPUT_COLUMNS,
  placeBody,
  toOutputSummary,
} from '../ai/outputs';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The AI chat's saved outputs (the Saved panel): slide decks, mind maps and
 * charts, private to the teacher in one school. Decks are edited and saved
 * back here. Bodies may be long, so these routes set their own body limit
 * (see hasOwnBodyLimit in app.ts).
 */

const MAX_LISTED = 200;
const BODY_BYTES = 512 * 1024;

const notFound = () => new ApiError(404, 'output_not_found', 'That saved item no longer exists.');
const tooLarge = bodyLimit({
  maxSize: BODY_BYTES,
  onError: () => {
    throw new ApiError(413, 'payload_too_large', 'Request too large.');
  },
});

/** A chart body must be a chart. */
function checkBody(kind: string, body: string) {
  if (kind !== 'chart') return;
  let ok = false;
  try {
    ok = ChartSpec.safeParse(JSON.parse(body)).success;
  } catch {
    ok = false;
  }
  if (!ok) throw new ApiError(400, 'invalid_input', 'That is not a chart.');
}

export const aiOutputRoutes = new Hono<AppEnv>()
  .get(routes.savedOutputs.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'ai.use', (db) =>
      db.query
        .selectFrom('ai_saved_outputs')
        .select(OUTPUT_COLUMNS)
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .orderBy('updated_at', 'desc')
        .limit(MAX_LISTED)
        .execute(),
    );
    return c.json(routes.savedOutputs.response.parse({ outputs: rows.map(toOutputSummary) }));
  })
  .get(routes.savedOutput.path, validate('param', SavedOutputParams), async (c) => {
    const { schoolId, outputId } = c.req.valid('param');
    const row = await inSchool(c, schoolId, 'ai.use', (db) =>
      loadOutput(db, c.var.user.id, schoolId, outputId),
    );
    if (!row) throw notFound();
    const body = await bodyOf(c.env, row);
    return c.json(routes.savedOutput.response.parse({ output: { ...toOutputSummary(row), body } }));
  })
  .post(
    routes.createSavedOutput.path,
    tooLarge,
    validate('param', SchoolParams),
    validate('json', SaveOutputBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const input = c.req.valid('json');
      checkBody(input.kind, input.body);
      const userId = c.var.user.id;
      const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
        // A chat id must be the teacher's own chat in this school.
        const chatId = input.chatId
          ? ((
              await db.query
                .selectFrom('ai_chats')
                .select('id')
                .where('user_id', '=', userId)
                .where('school_id', '=', schoolId)
                .where('id', '=', input.chatId)
                .executeTakeFirst()
            )?.id ?? null)
          : null;
        return insertOutput(c.env, db, {
          schoolId,
          userId,
          chatId,
          kind: input.kind,
          title: input.title,
          body: input.body,
        });
      });
      return c.json(routes.createSavedOutput.response.parse({ output: toOutputSummary(row) }), 201);
    },
  )
  .patch(
    routes.updateSavedOutput.path,
    tooLarge,
    validate('param', SavedOutputParams),
    validate('json', UpdateOutputBody),
    async (c) => {
      const { schoolId, outputId } = c.req.valid('param');
      const { title, body } = c.req.valid('json');
      const userId = c.var.user.id;
      const { row, old } = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const before = await loadOutput(db, userId, schoolId, outputId);
        if (!before) throw notFound();
        if (body !== undefined) checkBody(before.kind, body);
        const placed =
          body === undefined
            ? null
            : await placeBody(c.env, { schoolId, userId, id: outputId }, body);
        const updated = await db.query
          .updateTable('ai_saved_outputs')
          .set({
            ...(title !== undefined && { title }),
            ...(placed ?? {}),
            updated_at: Math.floor(Date.now() / 1000),
          })
          .where('user_id', '=', userId)
          .where('school_id', '=', schoolId)
          .where('id', '=', outputId)
          .returning(OUTPUT_COLUMNS)
          .executeTakeFirstOrThrow();
        return {
          row: updated,
          old: placed && before.r2_key !== placed.r2_key ? before.r2_key : null,
        };
      });
      if (old) c.executionCtx.waitUntil(c.env.FILES.delete(old));
      return c.json(routes.updateSavedOutput.response.parse({ output: toOutputSummary(row) }));
    },
  )
  .delete(routes.deleteSavedOutput.path, validate('param', SavedOutputParams), async (c) => {
    const { schoolId, outputId } = c.req.valid('param');
    const userId = c.var.user.id;
    const key = await inSchool(c, schoolId, 'ai.use', async (db) => {
      const row = await loadOutput(db, userId, schoolId, outputId);
      if (!row) throw notFound();
      await db.query
        .deleteFrom('ai_saved_outputs')
        .where('user_id', '=', userId)
        .where('school_id', '=', schoolId)
        .where('id', '=', outputId)
        .execute();
      return row.r2_key;
    });
    if (key) c.executionCtx.waitUntil(c.env.FILES.delete(key));
    return c.json({ ok: true as const });
  });
