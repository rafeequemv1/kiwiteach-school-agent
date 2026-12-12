import { budgetMonth, constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  BusinessInviteBody,
  isRole,
  MyBusinessParams,
  MyBusinessSchoolParams,
  type OwnedSchool,
  type Role,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { nowSeconds } from '../auth/crypto';
import { sendInvite } from '../auth/mailer';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { asUser, inBusinessSchools } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';
import { mailBrand } from '../platform/branding';
import { audit } from './settings';

/**
 * Settings, Business: what a business owner (business_owners, named by
 * operators) sees across the business's schools. Every school is opened
 * with inBusinessSchools, which checks the ownership and limits each query
 * to that one school, so nothing outside the business is reachable.
 */

const ok = { ok: true } as const;
const INVITE_DAYS = 14;
const PEOPLE_PER_SCHOOL = 500;

const count = <T extends { n: number | string | bigint } | undefined>(row: T) =>
  Number(row?.n ?? 0);

async function schoolStats(db: TenantDb, schoolId: string, userId: string): Promise<OwnedSchool> {
  const q = db.query;
  const [school, mine, staff, students, classes, invites, spend] = await Promise.all([
    q.selectFrom('schools').select('name').where('id', '=', schoolId).executeTakeFirstOrThrow(),
    q
      .selectFrom('memberships')
      .select(['role', 'status'])
      .where('school_id', '=', schoolId)
      .where('user_id', '=', userId)
      .executeTakeFirst(),
    q
      .selectFrom('memberships')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .where('status', '=', 'active')
      .where('role', '!=', 'student')
      .executeTakeFirst(),
    q
      .selectFrom('school_students')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .executeTakeFirst(),
    q
      .selectFrom('school_classes')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .executeTakeFirst(),
    q
      .selectFrom('school_invites')
      .select(({ fn }) => fn.countAll<number>().as('n'))
      .where('school_id', '=', schoolId)
      .where('expires_at', '>', nowSeconds())
      .executeTakeFirst(),
    q
      .selectFrom('ai_spend')
      .select('spent_micros')
      .where('school_id', '=', schoolId)
      .where('month', '=', budgetMonth())
      .executeTakeFirst(),
  ]);
  return {
    id: schoolId,
    name: school.name,
    myRole: mine?.status === 'active' && isRole(mine.role) ? mine.role : null,
    staff: count(staff),
    students: count(students),
    classes: count(classes),
    openInvites: count(invites),
    aiSpentMicros: Number(spend?.spent_micros ?? 0),
  };
}

export const businessOwnerRoutes = new Hono<AppEnv>()
  .get(routes.myBusinesses.path, async (c) => {
    const userId = c.var.user.id;
    const owned = await asUser(c, (db) =>
      db.query
        .selectFrom('business_owners as o')
        .innerJoin('businesses as b', 'b.id', 'o.business_id')
        .select(['b.id', 'b.name'])
        .where('o.user_id', '=', userId)
        .orderBy('b.name')
        .limit(20)
        .execute(),
    );
    const businesses = [];
    for (const b of owned) {
      const schools = await inBusinessSchools(c, b.id, (db, schoolId) =>
        schoolStats(db, schoolId, userId),
      );
      businesses.push({
        ...b,
        schools: schools.map((s) => s.value).sort((x, y) => x.name.localeCompare(y.name)),
      });
    }
    return c.json(routes.myBusinesses.response.parse({ businesses }));
  })

  .get(routes.myBusinessPeople.path, validate('param', MyBusinessParams), async (c) => {
    const { businessId } = c.req.valid('param');
    const perSchool = await inBusinessSchools(c, businessId, (db, schoolId) =>
      db.query
        .selectFrom('memberships as m')
        .innerJoin('users as u', 'u.id', 'm.user_id')
        .select(['m.user_id', 'm.role', 'u.display_name', 'u.email'])
        .where('m.school_id', '=', schoolId)
        .where('m.status', '=', 'active')
        .where('m.role', '!=', 'student')
        .orderBy('m.created_at')
        .limit(PEOPLE_PER_SCHOOL)
        .execute(),
    );
    const people = new Map<
      string,
      {
        userId: string;
        name: string | null;
        email: string;
        schools: { schoolId: string; role: Role }[];
      }
    >();
    for (const { schoolId, value } of perSchool) {
      for (const r of value) {
        if (!isRole(r.role)) continue;
        const person = people.get(r.user_id) ?? {
          userId: r.user_id,
          name: r.display_name,
          email: r.email,
          schools: [],
        };
        person.schools.push({ schoolId, role: r.role });
        people.set(r.user_id, person);
      }
    }
    const list = [...people.values()].sort((a, b) =>
      (a.name ?? a.email).localeCompare(b.name ?? b.email),
    );
    return c.json(routes.myBusinessPeople.response.parse({ people: list }));
  })

  /** The owner joins one of the business's schools as an admin, so it opens in the app. */
  .post(routes.joinBusinessSchool.path, validate('param', MyBusinessSchoolParams), async (c) => {
    const { businessId, schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    if (c.var.user.accountType === 'student' || c.var.user.demoExpiresAt !== null) {
      throw new ApiError(403, 'forbidden', 'Only staff accounts can join a school this way.');
    }
    await inBusinessSchools(
      c,
      businessId,
      async (db) => {
        const existing = await db.query
          .selectFrom('memberships')
          .select('status')
          .where('school_id', '=', schoolId)
          .where('user_id', '=', userId)
          .executeTakeFirst();
        if (existing) throw new ApiError(409, 'already_member', 'You are already in this school.');
        await db.query
          .insertInto('memberships')
          .values({ school_id: schoolId, user_id: userId, role: 'admin', status: 'active' })
          .execute();
        await audit(c, db, schoolId, 'business.owner_join', userId, { businessId });
      },
      [schoolId],
    );
    return c.json(routes.joinBusinessSchool.response.parse(ok));
  })

  /** Invites one person to several of the business's schools at once. */
  .post(
    routes.businessInvite.path,
    validate('param', MyBusinessParams),
    validate('json', BusinessInviteBody),
    async (c) => {
      const { businessId } = c.req.valid('param');
      const { email, role, schoolIds } = c.req.valid('json');
      const expires = nowSeconds() + INVITE_DAYS * 86_400;
      const inviter = { invited_by: c.var.user.id, inviter_name: c.var.user.displayName };
      const results = await inBusinessSchools(
        c,
        businessId,
        async (db, schoolId) => {
          const already = await db.query
            .selectFrom('memberships as m')
            .innerJoin('users as u', 'u.id', 'm.user_id')
            .select('m.user_id')
            .where('m.school_id', '=', schoolId)
            .where('u.email', '=', email)
            .executeTakeFirst();
          if (already) return null;
          try {
            await db.query
              .insertInto('school_invites')
              .values({ school_id: schoolId, email, role, ...inviter, expires_at: expires })
              .onConflict((oc) =>
                oc
                  .columns(['school_id', 'email'])
                  .doUpdateSet({ role, ...inviter, created_at: nowSeconds(), expires_at: expires }),
              )
              .execute();
          } catch (err) {
            if (constraintOf(err)?.detail === 'invite_limit') {
              throw new ApiError(409, 'invite_limit', 'A school has 500 open invitations.');
            }
            throw err;
          }
          await audit(c, db, schoolId, 'member.invite', email, { role, businessId });
          const school = await db.query
            .selectFrom('schools')
            .select('name')
            .where('id', '=', schoolId)
            .executeTakeFirstOrThrow();
          return school.name;
        },
        [...new Set(schoolIds)],
      );
      const brand = await mailBrand(c);
      for (const { value: schoolName } of results) {
        if (schoolName === null) continue;
        try {
          await sendInvite(
            c.env,
            c.var.config.emailFrom,
            email,
            {
              schoolName,
              role,
              inviter: c.var.user.displayName,
              link: `${c.var.config.appOrigin}/app/settings`,
            },
            brand,
          );
        } catch (err) {
          const { error, code } = errorFields(err);
          log('error', 'invite_email_failed', { requestId: c.var.requestId, error, code });
        }
      }
      return c.json(
        routes.businessInvite.response.parse({
          invited: results.filter((r) => r.value !== null).map((r) => r.schoolId),
          alreadyMember: results.filter((r) => r.value === null).map((r) => r.schoolId),
        }),
      );
    },
  );
