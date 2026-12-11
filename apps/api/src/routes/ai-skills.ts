import { constraintOf } from '@kiwiteach/db';
import { MemoryBody, MemoryParams, routes, SkillBody, SkillParams } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asUser } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * A teacher's own AI chat skills and memory notes. They belong to the teacher,
 * not a school, so every query pins the signed-in user and nothing else.
 */

const SKILL_COLUMNS = ['id', 'name', 'instructions', 'updated_at'] as const;

const skillNotFound = () => new ApiError(404, 'skill_not_found', 'That skill no longer exists.');

function teachersOnly(c: Context<AppEnv>) {
  if (c.var.user.accountType === 'student') {
    throw new ApiError(403, 'teachers_only', 'Skills are for teacher accounts.');
  }
}

const toSkill = (r: { id: string; name: string; instructions: string; updated_at: number }) => ({
  id: r.id,
  name: r.name,
  instructions: r.instructions,
  updatedAt: r.updated_at,
});

export const aiSkillRoutes = new Hono<AppEnv>()
  .get(routes.skills.path, async (c) => {
    teachersOnly(c);
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('ai_skills')
        .select(SKILL_COLUMNS)
        .where('user_id', '=', c.var.user.id)
        .orderBy('name')
        .execute(),
    );
    return c.json({ skills: rows.map(toSkill) });
  })
  .post(routes.createSkill.path, validate('json', SkillBody), async (c) => {
    teachersOnly(c);
    const body = c.req.valid('json');
    const id = crypto.randomUUID();
    const row = await asUser(c, async (db) => {
      try {
        return await db.query
          .insertInto('ai_skills')
          .values({ id, user_id: c.var.user.id, ...body })
          .returning(SKILL_COLUMNS)
          .executeTakeFirstOrThrow();
      } catch (err) {
        if (constraintOf(err)?.detail === 'skill_limit') {
          throw new ApiError(409, 'skill_limit', 'You can keep up to 30 skills.');
        }
        throw err;
      }
    });
    return c.json({ skill: toSkill(row) });
  })
  .patch(
    routes.updateSkill.path,
    validate('param', SkillParams),
    validate('json', SkillBody),
    async (c) => {
      teachersOnly(c);
      const { skillId } = c.req.valid('param');
      const row = await asUser(c, (db) =>
        db.query
          .updateTable('ai_skills')
          .set({ ...c.req.valid('json'), updated_at: now() })
          .where('user_id', '=', c.var.user.id)
          .where('id', '=', skillId)
          .returning(SKILL_COLUMNS)
          .executeTakeFirst(),
      );
      if (!row) throw skillNotFound();
      return c.json({ skill: toSkill(row) });
    },
  )
  .delete(routes.deleteSkill.path, validate('param', SkillParams), async (c) => {
    teachersOnly(c);
    const { skillId } = c.req.valid('param');
    const deleted = await asUser(c, (db) =>
      db.query
        .deleteFrom('ai_skills')
        .where('user_id', '=', c.var.user.id)
        .where('id', '=', skillId)
        .executeTakeFirst(),
    );
    if (deleted.numDeletedRows === 0n) throw skillNotFound();
    return c.json({ ok: true as const });
  })
  .get(routes.memories.path, async (c) => {
    teachersOnly(c);
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('ai_memories')
        .select(['id', 'content', 'created_at'])
        .where('user_id', '=', c.var.user.id)
        .orderBy('id', 'desc')
        .execute(),
    );
    return c.json({
      memories: rows.map((r) => ({ id: r.id, content: r.content, createdAt: r.created_at })),
    });
  })
  .post(routes.addMemory.path, validate('json', MemoryBody), async (c) => {
    teachersOnly(c);
    const { content } = c.req.valid('json');
    const row = await asUser(c, async (db) => {
      try {
        return await db.query
          .insertInto('ai_memories')
          .values({ user_id: c.var.user.id, content })
          .returning(['id', 'content', 'created_at'])
          .executeTakeFirstOrThrow();
      } catch (err) {
        if (constraintOf(err)?.detail === 'memory_limit') {
          throw new ApiError(409, 'memory_limit', 'You can keep up to 30 notes. Delete one first.');
        }
        throw err;
      }
    });
    return c.json({ memory: { id: row.id, content: row.content, createdAt: row.created_at } });
  })
  .delete(routes.deleteMemory.path, validate('param', MemoryParams), async (c) => {
    teachersOnly(c);
    const { memoryId } = c.req.valid('param');
    const deleted = await asUser(c, (db) =>
      db.query
        .deleteFrom('ai_memories')
        .where('user_id', '=', c.var.user.id)
        .where('id', '=', memoryId)
        .executeTakeFirst(),
    );
    if (deleted.numDeletedRows === 0n)
      throw new ApiError(404, 'memory_not_found', 'That note is gone.');
    return c.json({ ok: true as const });
  });
