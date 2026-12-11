import { constraintOf } from '@kiwiteach/db';
import { CreateSchoolBody, MembersQuery, routes, SchoolParams, Uuid } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sql } from 'kysely';
import * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { decodeCursor, encodeCursor } from '../lib/cursor';
import { forNewSchool, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/** The last row of a page: (name used for sorting, user id). */
const MemberCursor = z.tuple([z.string().max(120), Uuid]);

/** Each new school's monthly AI allowance: US$5 in micro-dollars (see migration 0010). */
const STARTING_AI_BUDGET = 5_000_000;

export const schoolRoutes = new Hono<AppEnv>()
  .post(routes.createSchool.path, validate('json', CreateSchoolBody), async (c) => {
    const { name, slug } = c.req.valid('json');
    const id = crypto.randomUUID();
    const userId = c.var.user.id;
    await forNewSchool(c, id, (db) => {
      const q = db.query;
      // One atomic batch; the database caps each person at 10 schools.
      return db.batch([
        q.insertInto('schools').values({ id, name, slug, created_by: userId }),
        q.insertInto('memberships').values({ school_id: id, user_id: userId, role: 'owner' }),
        q
          .insertInto('ai_budgets')
          .values({ school_id: id, monthly_limit_micros: STARTING_AI_BUDGET }),
        q.insertInto('audit_log').values({
          school_id: id,
          actor_id: userId,
          action: 'school.create',
          target: slug,
          request_id: c.var.requestId,
        }),
      ]);
    }).catch(createSchoolError);
    const school = { id, name, slug, role: 'owner' };
    return c.json(routes.createSchool.response.parse({ school }), 201);
  })

  .get(routes.getSchool.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const school = await inSchool(c, schoolId, 'school.read', async (db, role) => {
      const row = await db.query
        .selectFrom('schools')
        .select(['id', 'name', 'slug'])
        .where('id', '=', schoolId)
        .executeTakeFirst();
      if (!row) throw new ApiError(404, 'school_not_found', 'School not found.');
      return { ...row, role };
    });
    return c.json(routes.getSchool.response.parse({ school }));
  })

  .get(
    routes.listMembers.path,
    validate('param', SchoolParams),
    validate('query', MembersQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { role, limit, cursor } = c.req.valid('query');
      const after = cursor === undefined ? null : decodeCursor(cursor, MemberCursor);
      const sortName = sql<string>`coalesce(p.display_name, '')`;
      const rows = await inSchool(c, schoolId, 'members.read', (db) => {
        // Keyset pagination by (name, id): each page costs the same however deep it is.
        let query = db.query
          .selectFrom('memberships as m')
          .innerJoin('users as p', 'p.id', 'm.user_id')
          .select([
            'm.user_id as userId',
            'p.display_name as displayName',
            'm.role',
            'm.status',
            sortName.as('sortName'),
          ])
          .where('m.school_id', '=', schoolId)
          .orderBy(sortName)
          .orderBy('m.user_id')
          .limit(limit + 1);
        if (role) query = query.where('m.role', '=', role);
        if (after) {
          query = query.where(sql<boolean>`(${sortName}, m.user_id) > (${after[0]}, ${after[1]})`);
        }
        return query.execute();
      });
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      const nextCursor =
        rows.length > limit && last ? encodeCursor([last.sortName, last.userId]) : null;
      // Parsing strips sortName and anything else the contract does not list.
      return c.json(routes.listMembers.response.parse({ members: page, nextCursor }));
    },
  );

function createSchoolError(err: unknown): never {
  const broken = constraintOf(err);
  if (broken?.kind === 'unique' && broken.detail === 'schools.slug') {
    throw new ApiError(409, 'slug_taken', 'That web address is taken. Try another.');
  }
  if (broken?.kind === 'raised' && broken.detail === 'school_limit') {
    throw new ApiError(409, 'school_limit', 'You have reached the limit of 10 schools.');
  }
  if (broken?.kind === 'check') {
    throw new ApiError(400, 'invalid_input', 'Some details are not valid.', { cause: err });
  }
  throw err;
}
