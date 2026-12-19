import { beforeAll, describe, expect, it } from 'vitest';
import { NEET_MOCKS } from '../src/lib/neet-mocks';
import { chapterTest, NEET_TESTS, testHref } from '../src/lib/neet-tests';
import { call, callAs, seed } from './support';
import { insertPyq } from './support-pyq';

const test = NEET_TESTS.find((t) => t.kind === 'subject') as (typeof NEET_TESTS)[number];

beforeAll(async () => {
  await insertPyq({
    id: test.ids[0] as string,
    year: 2022,
    number: 3,
    stem: 'First test question',
  });
  await insertPyq({ id: test.ids[12] as string, year: 2022, number: 4, stem: 'Past the preview' });
});

describe('NEET chapter and subject tests', () => {
  it('never use a full mock question, and subject tests share none', () => {
    const mock = new Set(NEET_MOCKS.flatMap((m) => m.ids));
    expect(NEET_TESTS.flatMap((t) => t.ids).filter((id) => mock.has(id))).toEqual([]);
    for (const subject of ['physics', 'chemistry', 'botany', 'zoology']) {
      const tests = NEET_TESTS.filter((t) => t.kind === 'subject' && t.subject === subject);
      expect(tests).toHaveLength(3);
      const ids = tests.flatMap((t) => t.ids);
      expect(ids).toHaveLength(135);
      expect(new Set(ids).size).toBe(135);
    }
    for (const t of NEET_TESTS.filter((x) => x.kind === 'chapter')) {
      expect(t.ids.length).toBeGreaterThanOrEqual(10);
      expect(t.ids.length).toBeLessThanOrEqual(45);
    }
  });

  it('gives a chapter page its test link', () => {
    const t = chapterTest('physics', 'current-electricity');
    expect(t?.slug).toBe('neet-chapter-physics-current-electricity');
    expect(testHref(t?.slug ?? '')).toBe(
      '/neet/mock-tests?test=neet-chapter-physics-current-electricity#neet-tests',
    );
  });

  it('lists tests without question ids and opens the first questions to visitors', async () => {
    const list = (await (await call('/api/public/neet-tests')).json()) as Record<string, unknown>[];
    expect(list).toHaveLength(NEET_TESTS.length);
    expect(list[0]).not.toHaveProperty('ids');
    const res = await call(`/api/public/neet-tests/${test.slug}/preview`);
    const rows = (await res.json()) as { question_text: string }[];
    expect(rows.map((r) => r.question_text)).toEqual(['First test question']);
    expect((await call('/api/public/neet-tests/nope/preview')).status).toBe(404);
  });

  it('gives the whole test only to signed-in users', async () => {
    expect((await call(`/api/content/neet-tests/${test.slug}`)).status).toBe(401);
    const { body } = await callAs<{ question_text: string }[]>(
      seed.users.aStudent,
      `/api/content/neet-tests/${test.slug}`,
    );
    expect(body.map((r) => r.question_text)).toEqual(['First test question', 'Past the preview']);
  });
});
