import { env } from 'cloudflare:workers';
import { EXAM_DAYS, type StudyCatalog, type StudyProgress } from '@kiwiteach/shared';
import { NEXT_IAT } from '@kiwiteach/shared/iat';
import { beforeAll, describe, expect, it } from 'vitest';
import { iatTest } from '../src/lib/iat-tests';
import { neetMock } from '../src/lib/neet-mocks';
import { neetTest } from '../src/lib/neet-tests';
import { call, callAs, sessionFor } from './support';

/** The student's home: their own results and the tests on offer. */

const student = crypto.randomUUID();
const other = crypto.randomUUID();
const progress = async (id: string) => (await callAs<StudyProgress>(id, '/api/me/study')).body;

beforeAll(async () => {
  for (const id of [student, other]) await sessionFor(id);
  await env.DB.prepare(
    "insert or ignore into exams (id, slug, name) values (?, 'neet', 'NEET (UG)')",
  )
    .bind(crypto.randomUUID())
    .run();
});

describe('GET /api/me/study', () => {
  it('is empty for someone new', async () => {
    expect(await progress(student)).toEqual({ exams: [], targetYear: null, attempts: [] });
  });

  it('returns their own tests and answers, newest first, and nobody else’s', async () => {
    const start = async (id: string, body: unknown) =>
      (await callAs<{ attemptId: string }>(id, '/api/me/tests', { method: 'POST', body })).body
        .attemptId;
    const answers = { accountType: 'student', exams: ['iiser'], targetYear: 2027 };
    await callAs(student, '/api/me/onboarding', { method: 'POST', body: answers });
    const mock = await start(student, { kind: 'mock', slug: 'iat-full-mock-1' });
    await callAs(student, `/api/me/tests/${mock}/finish`, {
      method: 'POST',
      body: { correct: 30, wrong: 10, durationSeconds: 5400 },
    });
    await env.DB.prepare('update test_attempts set started_at = started_at - 100 where id = ?')
      .bind(mock)
      .run();
    await start(student, { kind: 'pyq', exam: 'neet', year: 2024, questionCount: 200 });
    await start(other, { kind: 'mock', slug: 'iat-full-mock-2' });

    const mine = await progress(student);
    expect(mine).toMatchObject({ exams: ['iiser'], targetYear: 2027 });
    expect(mine.attempts).toHaveLength(2);
    expect(mine.attempts[0]).toMatchObject({ kind: 'pyq', key: '2024', submittedAt: null });
    expect(mine.attempts[1]).toMatchObject({
      exam: 'iiser-iat',
      key: 'iat-full-mock-1',
      score: 110,
      maxScore: 240,
    });
    expect((await progress(other)).attempts.map((a) => a.key)).toEqual(['iat-full-mock-2']);
  });

  it('needs sign-in', async () => {
    expect((await call('/api/me/study')).status).toBe(401);
    expect((await call('/api/me/study/neet')).status).toBe(401);
  });
});

describe('GET /api/me/study/:exam', () => {
  const catalog = async (exam: string) =>
    (await callAs<StudyCatalog>(student, `/api/me/study/${exam}`)).body;

  it('lists tests that exist, at the exam’s own pace, without question ids', async () => {
    const neet = await catalog('neet');
    expect(neet.mocks[0]).toMatchObject({ questionCount: 180, minutes: 180, pdf: null });
    for (const m of neet.mocks) expect(neetMock(m.slug)).toBeDefined();
    for (const x of [...neet.subjectTests, ...neet.chapterTests]) {
      expect(neetTest(x.slug), x.slug).toBeDefined();
    }
    const iat = await catalog('iiser-iat');
    expect(iat.mocks[0]).toMatchObject({ questionCount: 60, minutes: 180 });
    expect(iat.mocks[0]?.pdf).toBe('/api/content/iat-pdf/iat-full-mock-1');
    for (const x of [...iat.mocks, ...iat.subjectTests, ...iat.chapterTests]) {
      expect(iatTest(x.slug), x.slug).toBeDefined();
    }
    expect(JSON.stringify([neet, iat])).not.toContain('"ids"');
    // The chapter's name alone, not the test's title.
    for (const x of [...neet.chapterTests, ...iat.chapterTests]) {
      expect(x.name).not.toMatch(/test$/i);
    }
  });

  it('refuses an exam without tests', async () => {
    expect((await callAs(student, '/api/me/study/jee')).status).toBe(400);
  });
});

it('counts down to the IAT date the site quotes', () => {
  const day = new Date(`${EXAM_DAYS['iiser-iat'].date}T00:00:00Z`);
  const text = day.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  expect(text.replace(',', '').replace(/^(\w+)/, '$1,')).toBe(NEXT_IAT.examDate);
});
