import { env } from 'cloudflare:workers';
import type { ChatEvent } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { deleteExpiredDemos } from '../src/auth/demo';
import { DEMO_CLASSES, DEMO_EXAMS, demoResult } from '../src/demo/fixtures';
import { blockedForDemo } from '../src/demo/limits';
import { demoAnswer } from '../src/demo/model';
import { call, callAs, callWith, type ErrorJson, seed, setCookie } from './support';

/** Demo mode (decision 0018): a throwaway account and sample school. */

let ip = 0;
async function startDemo(address = `198.51.100.${++ip}`) {
  const res = await call('/api/auth/demo', {
    method: 'POST',
    headers: { 'cf-connecting-ip': address },
  });
  const token = setCookie(res, '__Host-kt_session') ?? '';
  return { res, token, body: (await res.json()) as { redirect: string; expiresAt: number } };
}

interface Me {
  user: { id: string; demoExpiresAt?: number | null };
  schools: { id: string; name: string; role: string }[];
}

async function demoMe(token: string) {
  const res = await call('/api/me', { session: token });
  return (await res.json()) as Me;
}

describe('starting a demo', () => {
  it('signs in to a new sample school for 24 hours', async () => {
    const { res, token, body } = await startDemo();
    expect(res.status).toBe(201);
    expect(body.redirect).toBe('/app/overview');
    expect(res.headers.getSetCookie().join()).toContain('Max-Age=86400');
    const me = await demoMe(token);
    expect(me.user.demoExpiresAt).toBe(body.expiresAt);
    expect(me.schools).toEqual([
      expect.objectContaining({ name: 'KiwiTeach Demo Institute', role: 'owner' }),
    ]);
    const schoolId = me.schools[0]?.id;

    const classes = await call(`/api/schools/${schoolId}/classes`, { session: token });
    const list = (await classes.json()) as { classes: { id: string; name: string }[] };
    expect(list.classes.map((k) => k.name).sort()).toEqual(DEMO_CLASSES.map((k) => k.name));

    const klass = list.classes.find((k) => k.name === DEMO_CLASSES[0]?.name);
    const report = await call(`/api/schools/${schoolId}/reports/classes/${klass?.id}`, {
      session: token,
    });
    expect(report.status).toBe(200);
    const r = (await report.json()) as {
      exams: unknown[];
      students: { name: string; scores: Record<string, number> }[];
    };
    expect(r.exams).toHaveLength(DEMO_EXAMS.length);
    expect(r.students).toHaveLength(8);
    const first = r.students.find((s) => s.name === 'Aanya Sharma');
    expect(Object.values(first?.scores ?? {}).sort()).toEqual(
      DEMO_EXAMS.map((e) => demoResult('Aanya Sharma', e).score).sort(),
    );
  });

  it('never sees a real school, and real members never see the demo', async () => {
    const { token } = await startDemo();
    const me = await demoMe(token);
    for (const path of [`/api/schools/${seed.schoolA}`, `/api/schools/${seed.schoolA}/members`]) {
      const res = await call(path, { session: token });
      expect(res.status, path).toBe(404);
    }
    const outsider = await callAs<ErrorJson>(
      seed.users.aOwner,
      `/api/schools/${me.schools[0]?.id}`,
    );
    expect(outsider.status).toBe(404);
  });

  it('refuses what reaches outside the sample school', async () => {
    const { token } = await startDemo();
    const schoolId = (await demoMe(token)).schools[0]?.id;
    const tries: [string, string, unknown?][] = [
      ['POST', '/api/schools', { name: 'Real school', slug: 'real-school' }],
      ['POST', `/api/schools/${schoolId}/invites`, { email: 'x@example.com', role: 'teacher' }],
      ['GET', '/api/codes/ABCDEFGHJK'],
      ['GET', '/api/online-tests/ABCDEFGHJK'],
      ['PATCH', '/api/me/account-type', { accountType: 'student' }],
    ];
    for (const [method, path, body] of tries) {
      const res = await call(path, { method, body, session: token });
      expect(res.status, path).toBe(403);
      expect(((await res.json()) as ErrorJson).error.code).toBe('demo_blocked');
    }
    // Real accounts are not affected.
    expect(blockedForDemo('GET', '/api/schools/x/classes')).toBe(false);
    expect(blockedForDemo('POST', '/api/schools/x/billing/checkout')).toBe(true);
    const real = await callAs(seed.users.aTeacher, '/api/codes/ABCDEFGHJK');
    expect(real.status).toBe(404);
  });

  it('answers the assistant from the fixtures, spending nothing', async () => {
    const { token } = await startDemo();
    const schoolId = (await demoMe(token)).schools[0]?.id;
    const res = await call(`/api/schools/${schoolId}/chats/${crypto.randomUUID()}/ask`, {
      method: 'POST',
      body: { question: 'Which students need help?' },
      session: token,
    });
    expect(res.status).toBe(200);
    const events = (await res.text())
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as ChatEvent);
    const text = events.map((e) => (e.type === 'delta' ? e.text : '')).join('');
    expect(text).toContain('Students who need help');
    expect(text).toContain('demo assistant');
    expect(demoAnswer('compare the class averages')).toContain('Class averages');
  });

  it('is limited per address per minute and per day', async () => {
    const limited = await callWith(
      { DEMO_LIMITER: { limit: async () => ({ success: false }) } },
      '/api/auth/demo',
      { method: 'POST', origin: 'https://kiwiteach.test' },
    );
    expect(limited.status).toBe(429);

    const address = '203.0.113.77';
    const day = new Date().toISOString().slice(0, 10);
    const key = Array.from(
      new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`demo-start:ip:${address}`)),
      ),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
    await env.DB.prepare('insert into demo_starts (ip_key, day, starts) values (?, ?, 10)')
      .bind(key, day)
      .run();
    const { res, body } = await startDemo(address);
    expect(res.status).toBe(429);
    expect((body as unknown as ErrorJson).error.code).toBe('demo_limit');
  });

  it('ends after 24 hours and the daily job deletes it, leaving real data', async () => {
    const { token } = await startDemo();
    const me = await demoMe(token);
    await env.DB.prepare(
      "update users set demo_expires_at = unixepoch() - 1 where email like '%@demo.kiwiteach.invalid'",
    ).run();
    expect((await call('/api/me', { session: token })).status).toBe(401);

    expect(await deleteExpiredDemos(env)).toBeGreaterThan(16);
    const left = await env.DB.prepare(
      `select (select count(*) from users where demo_expires_at is not null) demos,
              (select count(*) from schools where id = ?1) school,
              (select count(*) from exam_attempts where school_id = ?1) attempts,
              (select count(*) from schools where id = ?2) real`,
    )
      .bind(me.schools[0]?.id, seed.schoolA)
      .first<{ demos: number; school: number; attempts: number; real: number }>();
    expect(left).toEqual({ demos: 0, school: 0, attempts: 0, real: 1 });
  });

  it('keeps every fixture result within the test', () => {
    for (const k of DEMO_CLASSES) {
      for (const name of k.students) {
        for (const e of DEMO_EXAMS) {
          const r = demoResult(name, e);
          expect(r.correct + r.wrong + r.unattempted).toBe(e.questionCount);
          for (const s of Object.values(r.subjects)) {
            expect(Math.min(s.correct, s.wrong, s.unattempted)).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });
});
