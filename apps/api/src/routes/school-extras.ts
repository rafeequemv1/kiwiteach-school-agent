import {
  BrandingBody,
  DeleteSchoolBody,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  MemberParams,
  MemberStatusBody,
  routes,
  SCHOOL_LOGO_PATH,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { isStaffRole, requireStaffSeats } from '../billing/limits';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { now } from '../exams/exam-info';
import { schoolPurgeTask, startSchoolPurge } from '../lib/school-files';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { audit, targetMember } from './settings';

/** Suspending members, branding, deleting a school, the audit log (see decision 0012). */

const ok = { ok: true } as const;
const _nowSeconds = now;

export const schoolExtraRoutes = new Hono<AppEnv>()
  /** Suspended members keep their place but cannot open the school until restored. */
  .patch(
    routes.setMemberStatus.path,
    validate('param', MemberParams),
    validate('json', MemberStatusBody),
    async (c) => {
      const { schoolId, userId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      if (userId === c.var.user.id) {
        throw new ApiError(400, 'not_yourself', 'You cannot suspend yourself.');
      }
      await inSchool(c, schoolId, 'members.manage', async (db, actor) => {
        const role = await targetMember(db, schoolId, userId, actor);
        if (status === 'active' && isStaffRole(role)) {
          // Restoring a suspended teacher takes a seat back.
          const was = await db.query
            .selectFrom('memberships')
            .select('status')
            .where('school_id', '=', schoolId)
            .where('user_id', '=', userId)
            .executeTakeFirst();
          if (was?.status !== 'active') await requireStaffSeats(db, schoolId);
        }
        await db.query
          .updateTable('memberships')
          .set({ status })
          .where('school_id', '=', schoolId)
          .where('user_id', '=', userId)
          .execute();
        await audit(
          c,
          db,
          schoolId,
          `member.${status === 'active' ? 'restore' : 'suspend'}`,
          userId,
        );
      });
      return c.json(routes.setMemberStatus.response.parse(ok));
    },
  )

  .patch(
    routes.setBranding.path,
    validate('param', SchoolParams),
    validate('json', BrandingBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { brandColor } = c.req.valid('json');
      await inSchool(c, schoolId, 'school.manage', async (db) => {
        await db.query
          .updateTable('schools')
          .set({ brand_color: brandColor })
          .where('id', '=', schoolId)
          .execute();
        await audit(c, db, schoolId, 'school.branding', null, { brandColor });
      });
      return c.json(routes.setBranding.response.parse(ok));
    },
  )

  /** The logo: a PNG, JPEG or WebP of at most 512 KB, sent as the request body. */
  .put(
    SCHOOL_LOGO_PATH,
    // Exempt from the app-wide 64 KB limit (app.ts); this is the logo's own.
    bodyLimit({
      maxSize: LOGO_MAX_BYTES,
      onError: (c) =>
        errorResponse(c, new ApiError(413, 'logo_size', 'Use an image under 512 KB.')),
    }),
    validate('param', SchoolParams),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const type = c.req.header('content-type')?.split(';')[0]?.trim() ?? '';
      if (!(LOGO_TYPES as readonly string[]).includes(type)) {
        throw new ApiError(415, 'logo_type', 'Use a PNG, JPEG or WebP image.');
      }
      const declared = Number(c.req.header('content-length') ?? 0);
      if (declared > LOGO_MAX_BYTES)
        throw new ApiError(413, 'logo_size', 'Use an image under 512 KB.');
      const old = await inSchool(c, schoolId, 'school.manage', async (db) => {
        const bytes = await c.req.arrayBuffer();
        if (bytes.byteLength === 0 || bytes.byteLength > LOGO_MAX_BYTES) {
          throw new ApiError(413, 'logo_size', 'Use an image under 512 KB.');
        }
        const key = `school-logos/${schoolId}/${crypto.randomUUID().slice(0, 8)}`;
        await c.env.FILES.put(key, bytes, { httpMetadata: { contentType: type } });
        const row = await db.query
          .selectFrom('schools')
          .select('logo_key')
          .where('id', '=', schoolId)
          .executeTakeFirstOrThrow();
        await db.query
          .updateTable('schools')
          .set({ logo_key: key })
          .where('id', '=', schoolId)
          .execute();
        await audit(c, db, schoolId, 'school.logo', null);
        return row.logo_key;
      });
      if (old) c.executionCtx.waitUntil(c.env.FILES.delete(old));
      return c.json(routes.removeLogo.response.parse(ok));
    },
  )

  .get(SCHOOL_LOGO_PATH, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const key = await inSchool(c, schoolId, 'school.read', async (db) => {
      const row = await db.query
        .selectFrom('schools')
        .select('logo_key')
        .where('id', '=', schoolId)
        .executeTakeFirstOrThrow();
      return row.logo_key;
    });
    const object = key ? await c.env.FILES.get(key) : null;
    if (!object) throw new ApiError(404, 'logo_not_found', 'No logo.');
    return new Response(object.body, {
      headers: {
        'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
        'cache-control': 'private, max-age=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  })

  .delete(routes.removeLogo.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const old = await inSchool(c, schoolId, 'school.manage', async (db) => {
      const row = await db.query
        .selectFrom('schools')
        .select('logo_key')
        .where('id', '=', schoolId)
        .executeTakeFirstOrThrow();
      await db.query
        .updateTable('schools')
        .set({ logo_key: null })
        .where('id', '=', schoolId)
        .execute();
      await audit(c, db, schoolId, 'school.logo_remove', null);
      return row.logo_key;
    });
    if (old) c.executionCtx.waitUntil(c.env.FILES.delete(old));
    return c.json(routes.removeLogo.response.parse(ok));
  })

  /** Deletes the school and everything in it. The owner types its web address to confirm. */
  .post(
    routes.deleteSchool.path,
    validate('param', SchoolParams),
    validate('json', DeleteSchoolBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { slug } = c.req.valid('json');
      const files = await inSchool(c, schoolId, 'school.manage', async (db) => {
        const row = await db.query
          .selectFrom('schools')
          .select('slug')
          .where('id', '=', schoolId)
          .executeTakeFirstOrThrow();
        if (row.slug !== slug) {
          throw new ApiError(400, 'slug_mismatch', 'Type the school’s web address to confirm.');
        }
        // Found first: the exams that name some of the files go with the school.
        const found = await schoolPurgeTask(db, schoolId, c.var.user.id);
        await db.query.deleteFrom('schools').where('id', '=', schoolId).execute();
        return found;
      });
      // Its logo, chat files, saved outputs and exam papers: a background job
      // deletes them page by page, resuming until done (lib/school-files.ts).
      await startSchoolPurge(c.env, files);
      return c.json(routes.deleteSchool.response.parse(ok));
    },
  )

  .get(routes.auditLog.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const before = Number(c.req.query('before') ?? 0) || null;
    const PAGE = 50;
    const rows = await inSchool(c, schoolId, 'audit.read', async (db) => {
      let q = db.query
        .selectFrom('audit_log')
        .select(['id', 'action', 'actor_id', 'target', 'meta', 'created_at'])
        .where('school_id', '=', schoolId)
        .orderBy('id', 'desc')
        .limit(PAGE + 1);
      if (before) q = q.where('id', '<', before);
      const entries = await q.execute();
      const ids = [...new Set(entries.flatMap((e) => (e.actor_id ? [e.actor_id] : [])))];
      const names = ids.length
        ? await db.query
            .selectFrom('memberships as m')
            .innerJoin('users as u', 'u.id', 'm.user_id')
            .select(['u.id', 'u.display_name'])
            .where('m.school_id', '=', schoolId)
            .where('m.user_id', 'in', ids)
            .execute()
        : [];
      const nameOf = new Map(names.map((n) => [n.id, n.display_name]));
      return entries.map((e) => ({
        id: e.id,
        action: e.action,
        actorName: (e.actor_id && nameOf.get(e.actor_id)) ?? null,
        target: e.target,
        meta: e.meta,
        createdAt: e.created_at,
      }));
    });
    const page = rows.slice(0, PAGE);
    const next = rows.length > PAGE ? (page.at(-1)?.id ?? null) : null;
    return c.json(routes.auditLog.response.parse({ entries: page, next }));
  });
