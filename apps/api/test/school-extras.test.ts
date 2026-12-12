import { env, exports } from 'cloudflare:workers';
import type {
  AdminMockTestsResponse,
  AdminOverviewResponse,
  AuditResponse,
  MyInvitesResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import type { Bindings } from '../src/env';
import {
  buildRequest,
  call,
  callAs,
  callWith,
  type ErrorJson,
  onPlan,
  seed,
  sessionFor,
} from './support';

// Seats and features beyond the default plan (billing/limits.ts).
beforeAll(async () => {
  await onPlan(seed.schoolA);
  await onPlan(seed.schoolB);
});

/** Uploads raw bytes (the test helper sends JSON bodies). */
async function upload(path: string, type: string, bytes: Uint8Array, session: string) {
  const base = buildRequest(path, { method: 'PUT', session });
  const headers = new Headers(base.headers);
  headers.set('content-type', type);
  return exports.default.fetch(new Request(base.url, { method: 'PUT', headers, body: bytes }));
}

/** Invitations, suspending, branding, the audit log, deleting a school, operator pages. */

const u = seed.users;
const school = seed.schoolA;
const id = () => crypto.randomUUID();

async function userWithEmail(email: string) {
  const userId = id();
  await env.DB.prepare('insert into users (id, email) values (?, ?)').bind(userId, email).run();
  return userId;
}

describe('invitations', () => {
  it('emails an invite that the invited person accepts after signing in', async () => {
    const sent: { to: string; subject: string }[] = [];
    const EMAIL = {
      send: async (m: unknown) => {
        sent.push(m as { to: string; subject: string });
        return { messageId: 't' };
      },
    } as unknown as SendEmail;
    const email = `invitee-${id().slice(0, 6)}@example.test`;
    const res = await callWith({ EMAIL } as Partial<Bindings>, `/api/schools/${school}/invites`, {
      method: 'POST',
      session: await sessionFor(u.aOwner),
      body: { email: email.toUpperCase(), role: 'teacher' },
    });
    expect(await res.json()).toEqual({ emailed: true });
    expect(sent[0]?.to).toBe(email);

    const invitee = await userWithEmail(email);
    await sessionFor(invitee);
    const mine = await callAs<z.infer<typeof MyInvitesResponse>>(invitee, '/api/invites');
    expect(mine.body.invites).toEqual([
      expect.objectContaining({ schoolId: school, role: 'teacher' }),
    ]);
    // Someone else cannot accept it.
    expect(
      (await callAs(u.bTeacher, `/api/invites/${school}/accept`, { method: 'POST' })).status,
    ).toBe(404);
    expect(
      (await callAs(invitee, `/api/invites/${school}/accept`, { method: 'POST' })).status,
    ).toBe(200);
    const me = await callAs<{ schools: { id: string; role: string }[] }>(invitee, '/api/me');
    expect(me.body.schools).toContainEqual(
      expect.objectContaining({ id: school, role: 'teacher' }),
    );
    expect(
      (await callAs<z.infer<typeof MyInvitesResponse>>(invitee, '/api/invites')).body.invites,
    ).toEqual([]);
  });

  it('raises a lower role on accept, and never lowers one', async () => {
    const path = `/api/schools/${school}/invites`;
    const roleIn = async (userId: string) =>
      (
        await env.DB.prepare('select role from memberships where school_id = ? and user_id = ?')
          .bind(school, userId)
          .first<{ role: string }>()
      )?.role;
    const join = async (role: string, invited: string) => {
      const email = `joined-${id().slice(0, 6)}@example.test`;
      const userId = await userWithEmail(email);
      // Invited first, then joined some other way (a member cannot be invited).
      await callAs(u.aOwner, path, { method: 'POST', body: { email, role: invited } });
      await env.DB.prepare('insert into memberships (school_id, user_id, role) values (?, ?, ?)')
        .bind(school, userId, role)
        .run();
      const res = await callAs(userId, `/api/invites/${school}/accept`, { method: 'POST' });
      expect(res.status).toBe(200);
      return roleIn(userId);
    };
    expect(await join('student', 'teacher')).toBe('teacher');
    expect(await join('admin', 'teacher')).toBe('admin');
  });

  it('keeps admin invites to the owner and lists and cancels invites', async () => {
    const path = `/api/schools/${school}/invites`;
    const admin = id();
    await sessionFor(admin);
    await env.DB.prepare(
      "insert into memberships (school_id, user_id, role) values (?, ?, 'admin')",
    )
      .bind(school, admin)
      .run();
    const asAdmin = await callAs<ErrorJson>(admin, path, {
      method: 'POST',
      body: { email: 'boss@example.test', role: 'admin' },
    });
    expect(asAdmin.body.error.code).toBe('owner_only');
    await callAs(admin, path, {
      method: 'POST',
      body: { email: 'kid@example.test', role: 'student' },
    });
    const list = await callAs<{ invites: { email: string }[] }>(admin, path);
    expect(list.body.invites.map((i) => i.email)).toContain('kid@example.test');
    await callAs(admin, `${path}/cancel`, { method: 'POST', body: { email: 'kid@example.test' } });
    const after = await callAs<{ invites: { email: string }[] }>(admin, path);
    expect(after.body.invites.map((i) => i.email)).not.toContain('kid@example.test');
    expect((await callAs(u.aTeacher, path)).status).toBe(403);
  });
});

describe('school management', () => {
  it('suspends a member, who then cannot open the school, and restores them', async () => {
    const member = id();
    await sessionFor(member);
    await env.DB.prepare(
      "insert into memberships (school_id, user_id, role) values (?, ?, 'teacher')",
    )
      .bind(school, member)
      .run();
    const status = (s: string) =>
      callAs(u.aOwner, `/api/schools/${school}/members/${member}/status`, {
        method: 'PATCH',
        body: { status: s },
      });
    expect((await status('suspended')).status).toBe(200);
    expect((await callAs(member, `/api/schools/${school}`)).status).toBe(404);
    expect((await status('active')).status).toBe(200);
    expect((await callAs(member, `/api/schools/${school}`)).status).toBe(200);
  });

  it('sets the brand colour and a logo that members can load', async () => {
    const brand = await callAs(u.aOwner, `/api/schools/${school}/branding`, {
      method: 'PATCH',
      body: { brandColor: '#1A7F5A' },
    });
    expect(brand.status).toBe(200);
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);
    const put = await upload(
      `/api/schools/${school}/logo`,
      'image/png',
      png,
      await sessionFor(u.aOwner),
    );
    expect(put.status).toBe(200);
    const me = await callAs<{ schools: { id: string; brandColor: string; logoVersion: string }[] }>(
      u.aTeacher,
      '/api/me',
    );
    const mine = me.body.schools.find((s) => s.id === school);
    expect(mine?.brandColor).toBe('#1a7f5a');
    expect(mine?.logoVersion).toBeTruthy();
    const logo = await call(`/api/schools/${school}/logo`, {
      session: await sessionFor(u.aTeacher),
    });
    expect(logo.headers.get('content-type')).toBe('image/png');
    await logo.arrayBuffer();
    expect(
      (await call(`/api/schools/${school}/logo`, { session: await sessionFor(u.bTeacher) })).status,
    ).toBe(404);
    const wrongType = await upload(
      `/api/schools/${school}/logo`,
      'image/svg+xml',
      new TextEncoder().encode('<svg/>'),
      await sessionFor(u.aOwner),
    );
    expect(wrongType.status).toBe(415);
  });

  it('accepts a logo above the app-wide 64 KB body limit, up to 512 KB', async () => {
    const big = new Uint8Array(200 * 1024);
    big.set([137, 80, 78, 71, 13, 10, 26, 10]);
    const session = await sessionFor(u.aOwner);
    const put = await upload(`/api/schools/${school}/logo`, 'image/png', big, session);
    expect(put.status).toBe(200);
    const tooBig = await upload(
      `/api/schools/${school}/logo`,
      'image/png',
      new Uint8Array(600 * 1024),
      session,
    );
    expect(tooBig.status).toBe(413);
  });

  it('records changes in the audit log for owners and admins', async () => {
    const res = await callAs<z.infer<typeof AuditResponse>>(
      u.aOwner,
      `/api/schools/${school}/audit`,
    );
    expect(res.body.entries.map((e) => e.action)).toContain('school.branding');
    expect((await callAs(u.aTeacher, `/api/schools/${school}/audit`)).status).toBe(403);
  });

  it('deletes a school only for its owner, with the web address typed', async () => {
    const owner = u.bOwner;
    const target = seed.schoolB;
    const slug = (
      await env.DB.prepare('select slug from schools where id = ?')
        .bind(target)
        .first<{ slug: string }>()
    )?.slug;
    const del = (who: string, typed: string) =>
      callAs<ErrorJson>(who, `/api/schools/${target}/delete`, {
        method: 'POST',
        body: { slug: typed },
      });
    expect((await del(u.bTeacher, slug ?? '')).status).toBe(403);
    expect((await del(owner, 'wrong')).body.error.code).toBe('slug_mismatch');
    expect((await del(owner, slug ?? '')).status).toBe(200);
    const left = await env.DB.prepare('select count(*) n from memberships where school_id = ?')
      .bind(target)
      .first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});

describe('operator pages', () => {
  it('shows totals and lets operators hide or price mock tests', async () => {
    const operator = id();
    await sessionFor(operator);
    await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
      .bind(operator)
      .run();
    const db = id();
    const test = id();
    await env.DB.batch([
      env.DB.prepare(
        `insert into b2c_mock_databases (id, slug, name, sort_order, is_active, created_at, updated_at) values (?, ?, 'Set', 1, 1, '2026', '2026')`,
      ).bind(db, `set-${db.slice(0, 6)}`),
      env.DB.prepare(
        `insert into b2c_mock_tests (id, database_id, title, duration_minutes, question_count, marks_correct, marks_wrong, marks_unattempted, access_tier, is_published, sort_order, created_at, updated_at, slug)
         values (?, ?, 'T', 10, 0, 4, -1, 0, 'free', 1, 1, '2026', '2026', ?)`,
      ).bind(test, db, `t-${test.slice(0, 6)}`),
    ]);
    const overview = await callAs<z.infer<typeof AdminOverviewResponse>>(
      operator,
      '/api/admin/overview',
    );
    expect(overview.body.users).toBeGreaterThan(5);
    expect((await callAs(u.aOwner, '/api/admin/overview')).status).toBe(403);
    await callAs(operator, `/api/admin/mock-tests/${test}`, {
      method: 'PATCH',
      body: { published: false },
    });
    const list = await callAs<z.infer<typeof AdminMockTestsResponse>>(
      operator,
      '/api/admin/mock-tests',
    );
    expect(list.body.tests.find((t) => t.id === test)?.published).toBe(false);
    expect((await callAs(u.aStudent, `/api/mock-tests/${test}`)).status).toBe(404);
  });
});
