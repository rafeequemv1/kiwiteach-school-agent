import {
  BlueprintBody,
  BlueprintParams,
  ExpandBlueprintBody,
  ExpandBlueprintParams,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { currentSyllabusSql, LIVE_STATUS } from '../lib/bank-store';
import { type BlueprintRow, expandBlueprint, toBlueprint } from '../lib/blueprint';
import { bank } from '../lib/class-test';
import { asPlatform, asUser, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Exam blueprints: KiwiTeach operators define them (Admin → Blueprints);
 * teachers start a class test from one, which the API turns into chapter
 * counts for one of the school's collections.
 */

const OPERATOR = ['operator'] as const;
const COLUMNS = ['id', 'name', 'description', 'spec', 'sort_order'] as const;
const now = () => Math.floor(Date.now() / 1000);

function present(row: BlueprintRow | undefined) {
  const blueprint = row && toBlueprint(row);
  if (!blueprint) throw new ApiError(404, 'blueprint_not_found', 'Blueprint not found.');
  return blueprint;
}

export const blueprintRoutes = new Hono<AppEnv>()
  .get(routes.blueprints.path, async (c) => {
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('exam_blueprints')
        .select(COLUMNS)
        .orderBy('sort_order')
        .orderBy('name')
        .limit(200)
        .execute(),
    );
    const blueprints = rows.map(toBlueprint).filter((b) => b !== null);
    return c.json(routes.blueprints.response.parse({ blueprints }));
  })

  .post(
    routes.expandBlueprint.path,
    validate('param', ExpandBlueprintParams),
    validate('json', ExpandBlueprintBody),
    async (c) => {
      const { schoolId, blueprintId } = c.req.valid('param');
      const { collectionId } = c.req.valid('json');
      const result = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const row = await db.query
          .selectFrom('exam_blueprints')
          .select(COLUMNS)
          .where('id', '=', blueprintId)
          .executeTakeFirst();
        const blueprint = present(row);
        const chapters = await bank(db, schoolId)
          .leftJoin('questions as q', (j) =>
            j
              .onRef('q.chapter_id', '=', 'c.id')
              .on('q.status', '=', LIVE_STATUS)
              .on(currentSyllabusSql),
          )
          .select((eb) => [
            'c.id',
            'c.name',
            'c.subject_name',
            'c.class_name',
            'c.biology_branch',
            'c.chapter_number',
            eb.fn.count<number>('q.id').as('questionCount'),
          ])
          .where('c.kb_id', '=', collectionId)
          .groupBy('c.id')
          .execute();
        if (chapters.length === 0) {
          throw new ApiError(404, 'collection_not_found', 'That collection is not available.');
        }
        return expandBlueprint(
          blueprint.spec,
          chapters.map((ch) => ({ ...ch, questionCount: Number(ch.questionCount) })),
        );
      });
      return c.json(routes.expandBlueprint.response.parse(result));
    },
  )

  .post(routes.createBlueprint.path, validate('json', BlueprintBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const blueprint = await asPlatform(c, OPERATOR, async (db) => {
      const id = crypto.randomUUID();
      await db.query
        .insertInto('exam_blueprints')
        .values({
          id,
          name: body.name,
          description: body.description,
          spec: JSON.stringify(body.spec),
          sort_order: body.sortOrder,
          updated_by: userId,
        })
        .execute();
      return present(
        await db.query
          .selectFrom('exam_blueprints')
          .select(COLUMNS)
          .where('id', '=', id)
          .executeTakeFirst(),
      );
    });
    return c.json(routes.createBlueprint.response.parse({ blueprint }), 201);
  })

  .patch(
    routes.updateBlueprint.path,
    validate('param', BlueprintParams),
    validate('json', BlueprintBody),
    async (c) => {
      const { blueprintId } = c.req.valid('param');
      const body = c.req.valid('json');
      const userId = c.var.user.id;
      const blueprint = await asPlatform(c, OPERATOR, async (db) => {
        await db.query
          .updateTable('exam_blueprints')
          .set({
            name: body.name,
            description: body.description,
            spec: JSON.stringify(body.spec),
            sort_order: body.sortOrder,
            updated_by: userId,
            updated_at: now(),
          })
          .where('id', '=', blueprintId)
          .execute();
        return present(
          await db.query
            .selectFrom('exam_blueprints')
            .select(COLUMNS)
            .where('id', '=', blueprintId)
            .executeTakeFirst(),
        );
      });
      return c.json(routes.updateBlueprint.response.parse({ blueprint }));
    },
  )

  .delete(routes.deleteBlueprint.path, validate('param', BlueprintParams), async (c) => {
    const { blueprintId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      const done = await db.query
        .deleteFrom('exam_blueprints')
        .where('id', '=', blueprintId)
        .executeTakeFirst();
      if (Number(done.numDeletedRows) === 0) {
        throw new ApiError(404, 'blueprint_not_found', 'Blueprint not found.');
      }
    });
    return c.json({ ok: true as const });
  });
