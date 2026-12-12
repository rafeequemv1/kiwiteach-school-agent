import { constraintOf } from '@kiwiteach/db';
import {
  CancelInviteBody,
  InviteBody,
  InviteParams,
  outranks,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { sendInvite } from '../auth/mailer';
import { isStaffRole, requireStaffSeats } from '../billing/limits';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asUser, inSchool, joiningSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';
import { mailBrand } from '../platform/branding';
import { audit } from './settings';

/** Email invitations: matched by the invited person's verified sign-in email. */

const INVITE_DAYS = 14;
const ok = { ok: true } as const;
const nowSeconds = now;

export const inviteRoutes = new Hono<AppEnv>()
  .get(routes.schoolInvites.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'members.manage', (db) =>
      db.query
        .selectFrom('school_invites')
        .select(['email', 'role', 'created_at', 'expires_at'])
        .where('school_id', '=', schoolId)
        .where('expires_at', '>', nowSeconds())
        .orderBy('created_at', 'desc')
        .limit(500)
        .execute(),
    );
    const invites = rows.map((r) => ({
      email: r.email,
      role: r.role,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
    }));
    return c.json(routes.schoolInvites.response.parse({ invites }));
  })

  .post(
    routes.invite.path,
    validate('param', SchoolParams),
    validate('json', InviteBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { email, role } = c.req.valid('json');
      const school = await inSchool(c, schoolId, 'members.manage', async (db, actor) => {
        if (role === 'admin' && actor !== 'owner') {
          throw new ApiError(403, 'owner_only', 'Only the school owner can make admins.');
        }
        const already = await db.query
          .selectFrom('memberships as m')
          .innerJoin('users as u', 'u.id', 'm.user_id')
          .select('m.user_id')
          .where('m.school_id', '=', schoolId)
          .where('u.email', '=', email)
          .executeTakeFirst();
        if (already) throw new ApiError(409, 'already_member', 'That person is already a member.');
        // An open staff invitation holds a seat until it is accepted or ends.
        if (isStaffRole(role)) await requireStaffSeats(db, schoolId, { invites: true, email });
        const expires = nowSeconds() + INVITE_DAYS * 86400;
        try {
          await db.query
            .insertInto('school_invites')
            .values({
              school_id: schoolId,
              email,
              role,
              invited_by: c.var.user.id,
              inviter_name: c.var.user.displayName,
              expires_at: expires,
            })
            .onConflict((oc) =>
              oc.columns(['school_id', 'email']).doUpdateSet({
                role,
                invited_by: c.var.user.id,
                inviter_name: c.var.user.displayName,
                created_at: nowSeconds(),
                expires_at: expires,
              }),
            )
            .execute();
        } catch (err) {
          if (constraintOf(err)?.detail === 'invite_limit') {
            throw new ApiError(409, 'invite_limit', 'This school has 500 open invitations.');
          }
          throw err;
        }
        await audit(c, db, schoolId, 'member.invite', email, { role });
        return db.query
          .selectFrom('schools')
          .select('name')
          .where('id', '=', schoolId)
          .executeTakeFirstOrThrow();
      });
      let emailed = true;
      try {
        await sendInvite(
          c.env,
          c.var.config.emailFrom,
          email,
          {
            schoolName: school.name,
            role,
            inviter: c.var.user.displayName,
            link: `${c.var.config.appOrigin}/app/settings`,
          },
          await mailBrand(c),
        );
      } catch (err) {
        // Name and code only: a mail error's message can carry the address.
        const { error, code } = errorFields(err);
        log('error', 'invite_email_failed', { requestId: c.var.requestId, error, code });
        emailed = false;
      }
      return c.json(routes.invite.response.parse({ emailed }));
    },
  )

  .post(
    routes.cancelInvite.path,
    validate('param', SchoolParams),
    validate('json', CancelInviteBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { email } = c.req.valid('json');
      await inSchool(c, schoolId, 'members.manage', async (db) => {
        await db.query
          .deleteFrom('school_invites')
          .where('school_id', '=', schoolId)
          .where('email', '=', email)
          .execute();
        await audit(c, db, schoolId, 'member.invite_cancel', email);
      });
      return c.json(routes.cancelInvite.response.parse(ok));
    },
  )

  /** Invitations to the signed-in person's verified email. */
  .get(routes.myInvites.path, async (c) => {
    const email = c.var.user.email.toLowerCase();
    const rows = await asUser(c, (db) =>
      db.query
        .selectFrom('school_invites as i')
        .select(['i.school_id', 'i.role', 'i.inviter_name'])
        .where('i.email', '=', email)
        .where('i.expires_at', '>', nowSeconds())
        .limit(50)
        .execute(),
    );
    const invites = await Promise.all(
      rows.map((r) =>
        joiningSchool(c, r.school_id, async (db) => {
          const school = await db.query
            .selectFrom('schools')
            .select('name')
            .where('id', '=', r.school_id)
            .executeTakeFirstOrThrow();
          return {
            schoolId: r.school_id,
            schoolName: school.name,
            role: r.role,
            invitedBy: r.inviter_name,
          };
        }),
      ),
    );
    return c.json(routes.myInvites.response.parse({ invites }));
  })

  .post(routes.acceptInvite.path, validate('param', InviteParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const user = c.var.user;
    const email = user.email.toLowerCase();
    const invite = await asUser(c, (db) =>
      db.query
        .selectFrom('school_invites')
        .select(['role'])
        .where('email', '=', email)
        .where('school_id', '=', schoolId)
        .where('expires_at', '>', nowSeconds())
        .executeTakeFirst(),
    );
    if (!invite) throw new ApiError(404, 'invite_not_found', 'That invitation has ended.');
    await joiningSchool(c, schoolId, async (db) => {
      const current = await db.query
        .selectFrom('memberships')
        .select('role')
        .where('school_id', '=', schoolId)
        .where('user_id', '=', user.id)
        .executeTakeFirst();
      const becomesStaff = isStaffRole(invite.role) && (!current || !isStaffRole(current.role));
      if (becomesStaff) await requireStaffSeats(db, schoolId);
      if (!current) {
        await db.query
          .insertInto('memberships')
          .values({ school_id: schoolId, user_id: user.id, role: invite.role })
          .onConflict((oc) => oc.doNothing())
          .execute();
      } else if (outranks(invite.role, current.role)) {
        // Already a member with a lower role (say a student who joined by code): upgrade.
        await db.query
          .updateTable('memberships')
          .set({ role: invite.role })
          .where('school_id', '=', schoolId)
          .where('user_id', '=', user.id)
          .execute();
      }
      await db.query
        .deleteFrom('school_invites')
        .where('school_id', '=', schoolId)
        .where('email', '=', email)
        .execute();
      await audit(c, db, schoolId, 'member.invite_accept', user.id, { role: invite.role });
    });
    return c.json(routes.acceptInvite.response.parse(ok));
  })

  .post(routes.declineInvite.path, validate('param', InviteParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const email = c.var.user.email.toLowerCase();
    const found = await asUser(c, (db) =>
      db.query
        .selectFrom('school_invites')
        .select('school_id')
        .where('email', '=', email)
        .where('school_id', '=', schoolId)
        .executeTakeFirst(),
    );
    if (found) {
      await joiningSchool(c, schoolId, (db) =>
        db.query
          .deleteFrom('school_invites')
          .where('school_id', '=', schoolId)
          .where('email', '=', email)
          .execute(),
      );
    }
    return c.json(routes.declineInvite.response.parse(ok));
  });
