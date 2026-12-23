import { env } from 'cloudflare:workers';
import type { OnboardingReport } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { callAs, type ErrorJson, seed, sessionFor } from './support';

/** The questions after signing up, and Admin > Onboarding. */

const operator = crypto.randomUUID();
const student = crypto.randomUUID();
const teacher = crypto.randomUUID();
const skipper = crypto.randomUUID();

type Me = { onboarded?: boolean; user: { accountType: string | null } };

beforeAll(async () => {
  for (const id of [operator, student, teacher, skipper]) await sessionFor(id);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
});

const answer = (user: string, body: Record<string, unknown>) =>
  callAs<ErrorJson>(user, '/api/me/onboarding', { method: 'POST', body });
const me = async (user: string) => (await callAs<Me>(user, '/api/me')).body;
const report = async () => (await callAs<OnboardingReport>(operator, '/api/admin/onboarding')).body;

describe('onboarding', () => {
  it('asks once, saves the answers and shows them to operators', async () => {
    const before = await report();
    expect(await me(student)).toMatchObject({ onboarded: false, user: { accountType: null } });

    const s = { accountType: 'student', exams: ['neet', 'iiser'], targetYear: 2027 };
    expect((await answer(student, s)).status).toBe(200);
    expect(await me(student)).toMatchObject({ onboarded: true, user: { accountType: 'student' } });
    // A teacher's exams are not kept: only what belongs to the account type.
    await answer(teacher, {
      accountType: 'teacher',
      classes: ['11', '12'],
      subjects: ['physics'],
      exams: ['jee'],
      targetYear: 2028,
    });
    // Someone who skipped while that was possible is asked again.
    await env.DB.prepare('insert into user_onboarding (user_id, skipped) values (?, 1)')
      .bind(skipper)
      .run();
    expect((await me(skipper)).onboarded).toBe(false);

    const after = await report();
    expect(after.answered - before.answered).toBe(2);
    expect(before.waiting - after.waiting).toBe(2);
    expect(after.exams).toEqual(
      expect.arrayContaining([
        { id: 'neet', count: 1 },
        { id: 'iiser', count: 1 },
      ]),
    );
    expect(after.exams.some((e) => e.id === 'jee')).toBe(false);
    expect(after.years).toEqual([{ id: '2027', count: 1 }]);
    expect(after.latest.find((a) => a.userId === teacher)).toMatchObject({
      accountType: 'teacher',
      exams: [],
      targetYear: null,
      classes: ['11', '12'],
      subjects: ['physics'],
    });
  });

  it('refuses missing or unknown answers', async () => {
    const bad = [
      { accountType: 'student' },
      { accountType: 'student', skipped: true },
      { accountType: 'student', exams: ['neet'] },
      { accountType: 'teacher', classes: ['11'] },
      { accountType: 'student', exams: ['sat'] },
      { accountType: 'student', exams: ['neet'], targetYear: 1999 },
      { exams: ['neet'] },
    ];
    for (const body of bad) expect((await answer(student, body)).status).toBe(400);
  });

  it('keeps a student of a school from becoming a teacher, and saves nothing', async () => {
    const user = seed.users.aStudent;
    const res = await answer(user, {
      accountType: 'teacher',
      classes: ['11'],
      subjects: ['physics'],
    });
    expect([res.status, res.body.error.code]).toEqual([409, 'student_member']);
    expect((await me(user)).onboarded).toBe(false);
  });
});
