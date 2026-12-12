import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetTiers } from '../src/billing/tiers';
import { BILLING, DODO_BASE, PRO_YEARLY } from './billing-support';
import { callAs, callWith, type ErrorJson, onPlan, seed, sessionFor } from './support';

/** Seat limits and feature flags of a school's plan (decision 0017), and subscription changes. */

const u = seed.users;
const a = seed.schoolA;
const b = seed.schoolB;

afterEach(() => vi.restoreAllMocks());

const invite = (email: string, role: string) =>
  callAs<ErrorJson>(u.aOwner, `/api/schools/${a}/invites`, {
    method: 'POST',
    body: { email, role },
  });

describe('staff seats', () => {
  it('refuses a staff invitation when every seat is used, until the plan grows', async () => {
    // Alpha (default plan, 3 staff seats) has an owner and two teachers.
    const full = await invite('new-teacher@example.test', 'teacher');
    expect([full.status, full.body.error.code]).toEqual([409, 'staff_seats_full']);
    // Students do not take staff seats.
    expect((await invite('pupil@example.test', 'student')).status).toBe(200);
    // Nor may a student be promoted into a full staff.
    const promote = await callAs<ErrorJson>(u.aOwner, `/api/schools/${a}/members/${u.aStudent}`, {
      method: 'PATCH',
      body: { role: 'teacher' },
    });
    expect(promote.body.error.code).toBe('staff_seats_full');

    await onPlan(a, 'pro');
    expect((await invite('new-teacher@example.test', 'teacher')).status).toBe(200);
    await env.DB.prepare('delete from school_plans where school_id = ?').bind(a).run();
  });
});

describe('student seats', () => {
  it('refuses adding students past the plan, and says how many are left', async () => {
    const rows = Array.from({ length: 59 }, (_, i) =>
      env.DB.prepare('insert into school_students (id, school_id, name) values (?, ?, ?)').bind(
        crypto.randomUUID(),
        b,
        `Student ${i}`,
      ),
    );
    await env.DB.batch(rows);
    const add = (name: string) =>
      callAs<ErrorJson>(u.bOwner, `/api/schools/${b}/students`, {
        method: 'POST',
        body: { name },
      });
    expect((await add('Number sixty')).status).toBe(201);
    const over = await add('Number sixty-one');
    expect([over.status, over.body.error.code]).toEqual([409, 'student_seats_full']);
    const imported = await callAs<ErrorJson>(u.bOwner, `/api/schools/${b}/students/import`, {
      method: 'POST',
      body: { classId: null, students: [{ name: 'Late' }] },
    });
    expect(imported.body.error?.code).toBe('student_seats_full');
  });
});

describe('feature flags', () => {
  it('keeps reports and online exams to plans that include them', async () => {
    const klass = await callAs<{ class: { id: string } }>(u.aOwner, `/api/schools/${a}/classes`, {
      method: 'POST',
      body: { name: 'Flags 1' },
    });
    const report = `/api/schools/${a}/reports/classes/${klass.body.class.id}`;
    const refused = await callAs<ErrorJson>(u.aOwner, report);
    expect([refused.status, refused.body.error.code]).toEqual([403, 'plan_feature']);
    await onPlan(a, 'pro');
    expect((await callAs(u.aOwner, report)).status).toBe(200);

    await env.DB.prepare(
      `insert into plan_tiers (key, title, pricing, flags) values ('tiny', 'Tiny', 'free',
        '{"onlineExams":false,"studentProfiles":true,"reports":false,"prioritySupport":false}')`,
    ).run();
    forgetTiers();
    await onPlan(a, 'tiny');
    const exam = await callAs<ErrorJson>(u.aOwner, `/api/schools/${a}/online-exams`, {
      method: 'POST',
      body: {
        testId: crypto.randomUUID(),
        name: 'No exams here',
        opensAt: 1,
        closesAt: Math.floor(Date.now() / 1000) + 3600,
        durationMinutes: 30,
        marksCorrect: 4,
        marksWrong: 1,
        shuffle: false,
        results: 'on_submit',
      },
    });
    expect([exam.status, exam.body.error.code]).toEqual([403, 'plan_feature']);
    await env.DB.prepare('delete from school_plans where school_id = ?').bind(a).run();
  });
});

describe('changing the subscription in the app', () => {
  const path = `/api/schools/${b}/billing/subscription`;
  const send = async (userId: string, body: unknown) => {
    const res = await callWith(BILLING, path, {
      method: 'POST',
      body,
      session: await sessionFor(userId),
    });
    return { status: res.status, body: (await res.json()) as ErrorJson & { pending: boolean } };
  };

  it('cancels, resumes and changes plan through Dodo, for billing managers only', async () => {
    expect((await send(u.bOwner, { action: 'cancel' })).body.error.code).toBe('no_subscription');
    await env.DB.prepare(
      `insert or replace into school_plans (school_id, plan_key, source, billing_interval, subscription_id)
       values (?, 'pro', 'dodo', 'monthly', 'sub_test_1')`,
    )
      .bind(b)
      .run();
    const sent: { url: string; method: string; body: unknown }[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith(DODO_BASE)) throw new Error(`unexpected fetch ${url}`);
      sent.push({ url, method: init?.method ?? 'GET', body: JSON.parse(String(init?.body)) });
      return Response.json({});
    });

    expect((await send(u.bTeacher, { action: 'cancel' })).status).toBe(403);
    expect((await send(u.aOwner, { action: 'cancel' })).status).toBe(404);
    const cancel = await send(u.bOwner, { action: 'cancel' });
    expect(cancel.body).toEqual({ ok: true, pending: false });
    expect(sent[0]).toEqual({
      url: `${DODO_BASE}/subscriptions/sub_test_1`,
      method: 'PATCH',
      body: { cancel_at_next_billing_date: true },
    });
    const row = await env.DB.prepare(
      'select cancel_at_period_end as c from school_plans where school_id = ?',
    )
      .bind(b)
      .first<{ c: number }>();
    expect(row?.c).toBe(1);
    await send(u.bOwner, { action: 'resume' });
    expect(sent[1]?.body).toEqual({ cancel_at_next_billing_date: false });

    const change = await send(u.bOwner, { action: 'change', plan: 'pro', interval: 'yearly' });
    expect(change.body).toEqual({ ok: true, pending: true });
    expect(sent[2]).toMatchObject({
      url: `${DODO_BASE}/subscriptions/sub_test_1/change-plan`,
      method: 'POST',
      body: { product_id: PRO_YEARLY, quantity: 1 },
    });
    // The plan itself waits for Dodo's webhook.
    const plan = await env.DB.prepare(
      'select billing_interval as i from school_plans where school_id = ?',
    )
      .bind(b)
      .first<{ i: string }>();
    expect(plan?.i).toBe('monthly');
  });
});
