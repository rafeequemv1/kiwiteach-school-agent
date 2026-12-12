import { constraintOf, type PlatformSkillsTable } from '@kiwiteach/db';
import { PlatformSkillBody, PlatformSkillParams, routes } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { Hono } from 'hono';
import type { Selectable } from 'kysely';
import { SKILL_FORMATS } from '../ai/skill-formats';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform, asUser } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Platform AI skills (migration 0066): operators write them in Admin →
 * Skills catalog; any teacher installs one, which copies it into their own
 * ai_skills (remembering where it came from) so they can edit their copy.
 */

const OPERATOR = ['operator'] as const;
const COLUMNS = [
  'id',
  'name',
  'description',
  'instructions',
  'tools',
  'status',
  'updated_at',
] as const;

type Row = Pick<Selectable<PlatformSkillsTable>, (typeof COLUMNS)[number]>;

const toolsOf = (json: string): string[] => {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
};

const toSkill = (r: Row) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  instructions: r.instructions,
  tools: toolsOf(r.tools),
  enabled: r.status === 'enabled',
  updatedAt: r.updated_at,
});

const notFound = () => new ApiError(404, 'skill_not_found', 'That skill no longer exists.');
const taken = () => new ApiError(409, 'skill_name_taken', 'A platform skill has that name.');

function columnsOf(body: ReturnType<typeof PlatformSkillBody.parse>) {
  return {
    name: body.name,
    description: body.description,
    instructions: body.instructions,
    tools: JSON.stringify(body.tools),
    status: body.enabled ? ('enabled' as const) : ('disabled' as const),
  };
}

async function uniqueName<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (constraintOf(err)?.kind === 'unique') throw taken();
    throw err;
  }
}

function teachersOnly(c: Context<AppEnv>) {
  if (c.var.user.accountType === 'student') {
    throw new ApiError(403, 'teachers_only', 'Skills are for teacher accounts.');
  }
}

/** The teacher's copy: the instructions, and the tools the skill leans on. */
export function installedInstructions(instructions: string, tools: string[]): string {
  const hint = tools.length > 0 ? `\n\nTools this skill uses: ${tools.join(', ')}.` : '';
  return `${instructions.slice(0, 4000 - hint.length)}${hint}`;
}

export const platformSkillRoutes = new Hono<AppEnv>()
  .get(routes.platformSkillsAdmin.path, async (c) => {
    const rows = await asPlatform(c, OPERATOR, (db) =>
      db.query.selectFrom('platform_skills').select(COLUMNS).orderBy('name').execute(),
    );
    // The chat's built-in formats; the web adds the starter skills it offers teachers.
    const builtIns = Object.entries(SKILL_FORMATS).map(([key, instructions]) => ({
      key,
      instructions,
    }));
    return c.json(
      routes.platformSkillsAdmin.response.parse({ skills: rows.map(toSkill), builtIns }),
    );
  })

  .post(routes.createPlatformSkill.path, validate('json', PlatformSkillBody), async (c) => {
    const body = c.req.valid('json');
    const row = await asPlatform(c, OPERATOR, (db) =>
      uniqueName(async () => {
        const id = crypto.randomUUID();
        const created = await db.query
          .insertInto('platform_skills')
          .values({ id, ...columnsOf(body), created_by: c.var.user.id })
          .returning(COLUMNS)
          .executeTakeFirstOrThrow();
        await platformAudit(c, db, 'platform_skill.create', id, { name: body.name });
        return created;
      }),
    );
    return c.json(routes.createPlatformSkill.response.parse({ skill: toSkill(row) }));
  })

  .patch(
    routes.updatePlatformSkill.path,
    validate('param', PlatformSkillParams),
    validate('json', PlatformSkillBody),
    async (c) => {
      const { platformSkillId } = c.req.valid('param');
      const body = c.req.valid('json');
      const row = await asPlatform(c, OPERATOR, (db) =>
        uniqueName(async () => {
          const updated = await db.query
            .updateTable('platform_skills')
            .set({ ...columnsOf(body), updated_at: now() })
            .where('id', '=', platformSkillId)
            .returning(COLUMNS)
            .executeTakeFirst();
          if (!updated) throw notFound();
          await platformAudit(c, db, 'platform_skill.update', platformSkillId, {
            enabled: body.enabled,
          });
          return updated;
        }),
      );
      return c.json(routes.updatePlatformSkill.response.parse({ skill: toSkill(row) }));
    },
  )

  .delete(routes.deletePlatformSkill.path, validate('param', PlatformSkillParams), async (c) => {
    const { platformSkillId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      const deleted = await db.query
        .deleteFrom('platform_skills')
        .where('id', '=', platformSkillId)
        .executeTakeFirst();
      if (deleted.numDeletedRows === 0n) throw notFound();
      await platformAudit(c, db, 'platform_skill.delete', platformSkillId);
    });
    return c.json(routes.deletePlatformSkill.response.parse({ ok: true }));
  })

  .get(routes.catalogSkills.path, async (c) => {
    teachersOnly(c);
    const userId = c.var.user.id;
    const [rows, mine] = await asUser(c, (db) =>
      Promise.all([
        db.query
          .selectFrom('platform_skills')
          .select(COLUMNS)
          .where('status', '=', 'enabled')
          .orderBy('name')
          .execute(),
        db.query
          .selectFrom('ai_skills')
          .select('platform_skill_id')
          .where('user_id', '=', userId)
          .where('platform_skill_id', 'is not', null)
          .execute(),
      ]),
    );
    const installed = new Set(mine.map((r) => r.platform_skill_id));
    const skills = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      tools: toolsOf(r.tools),
      installed: installed.has(r.id),
    }));
    return c.json(routes.catalogSkills.response.parse({ skills }));
  })

  .post(routes.installCatalogSkill.path, validate('param', PlatformSkillParams), async (c) => {
    teachersOnly(c);
    const { platformSkillId } = c.req.valid('param');
    const userId = c.var.user.id;
    const row = await asUser(c, async (db) => {
      const source = await db.query
        .selectFrom('platform_skills')
        .select(COLUMNS)
        .where('id', '=', platformSkillId)
        .where('status', '=', 'enabled')
        .executeTakeFirst();
      if (!source) throw notFound();
      const existing = await db.query
        .selectFrom('ai_skills')
        .select(['id', 'name', 'instructions', 'updated_at'])
        .where('user_id', '=', userId)
        .where('platform_skill_id', '=', platformSkillId)
        .executeTakeFirst();
      if (existing) return existing;
      try {
        return await db.query
          .insertInto('ai_skills')
          .values({
            id: crypto.randomUUID(),
            user_id: userId,
            name: source.name,
            instructions: installedInstructions(source.instructions, toolsOf(source.tools)),
            platform_skill_id: source.id,
          })
          .returning(['id', 'name', 'instructions', 'updated_at'])
          .executeTakeFirstOrThrow();
      } catch (err) {
        if (constraintOf(err)?.detail === 'skill_limit') {
          throw new ApiError(409, 'skill_limit', 'You can keep up to 30 skills.');
        }
        throw err;
      }
    });
    const skill = {
      id: row.id,
      name: row.name,
      instructions: row.instructions,
      updatedAt: row.updated_at,
    };
    return c.json(routes.installCatalogSkill.response.parse({ skill }));
  });
