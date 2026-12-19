import { beforeAll, describe, expect, it } from 'vitest';
import { NEET_MOCKS } from '../src/lib/neet-mocks';
import { call, callAs, seed } from './support';
import { insertPyq } from './support-pyq';

const mock = NEET_MOCKS[0] as (typeof NEET_MOCKS)[number];

beforeAll(async () => {
  // Two of the first mock's questions: one inside the free preview, one past it.
  await insertPyq({ id: mock.ids[11] as string, year: 2021, number: 1, stem: 'Past the preview' });
  await insertPyq({
    id: mock.ids[0] as string,
    year: 2021,
    number: 2,
    stem: '175. First mock question',
  });
});

describe('NEET full mocks', () => {
  it('are five 180-question papers with no question in two of them', () => {
    expect(NEET_MOCKS).toHaveLength(5);
    for (const m of NEET_MOCKS) expect(m.ids).toHaveLength(180);
    const all = NEET_MOCKS.flatMap((m) => m.ids);
    expect(new Set(all).size).toBe(all.length);
  });

  it('lists the mocks without their question ids', async () => {
    const res = await call('/api/public/neet-mocks');
    expect(res.status).toBe(200);
    const list = (await res.json()) as Record<string, unknown>[];
    expect(list[0]).toMatchObject({ slug: mock.slug, title: mock.title, question_count: 180 });
    expect(list[0]?.stats).toMatchObject({ class11: expect.any(Number), chapters: 80 });
    expect(list[0]).not.toHaveProperty('ids');
  });

  it('opens only the first questions to visitors', async () => {
    const res = await call(`/api/public/neet-mocks/${mock.slug}/preview`);
    const rows = (await res.json()) as { question_text: string }[];
    expect(rows.map((r) => r.question_text)).toEqual(['First mock question']);
    expect((await call('/api/public/neet-mocks/no-such-mock/preview')).status).toBe(404);
  });

  it('gives the whole mock, in mock order, only to signed-in users', async () => {
    expect((await call(`/api/content/neet-mocks/${mock.slug}`)).status).toBe(401);
    const { body } = await callAs<{ question_text: string; metadata: { source_paper: string } }[]>(
      seed.users.aStudent,
      `/api/content/neet-mocks/${mock.slug}`,
    );
    expect(body.map((r) => r.question_text)).toEqual(['First mock question', 'Past the preview']);
    expect(body[0]?.metadata.source_paper).toBe('NEET 2021');
    expect(body[0]?.metadata).toMatchObject({ source_question_number: null });
  });
});
