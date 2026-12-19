import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { NEET_MOCKS } from '../src/lib/neet-mocks';
import { call } from './support';
import { insertPyq } from './support-pyq';

const mockId = (NEET_MOCKS[0] as (typeof NEET_MOCKS)[number]).ids[5] as string;

async function tag(
  id: string,
  t: { difficulty: string; seconds: number; ncert: string; meta: object },
) {
  await env.DB.prepare(
    'update questions set difficulty = ?, time_to_solve = ?, ncert_source = ?, explanation = ?, meta = ? where id = ?',
  )
    .bind(t.difficulty, t.seconds, t.ncert, `Explanation of ${id}`, JSON.stringify(t.meta), id)
    .run();
}

const optics = {
  chapter: 'Ray Optics and Optical Instruments',
  chapter_subject: 'Physics',
  chapter_slug: 'ray-optics',
  chapter_class: 12,
};
const motion = {
  chapter: 'Motion in a Straight Line',
  chapter_subject: 'Physics',
  chapter_slug: 'motion-in-a-straight-line',
  chapter_class: 11,
};

beforeAll(async () => {
  const a = await insertPyq({ year: 2019, number: 1, stem: 'A lens question' });
  const b = await insertPyq({ year: 2019, number: 2, stem: 'A velocity question' });
  const hard = await insertPyq({ year: 2020, number: 1, stem: 'A very hard lens question' });
  const easy = await insertPyq({ year: 2020, number: 2, stem: 'An easy lens question' });
  await insertPyq({ id: mockId, year: 2020, number: 3, stem: 'A mock-only question' });
  await tag(a, {
    difficulty: 'easy',
    seconds: 30,
    ncert: 'NCERT Class 12 Physics, 9.5',
    meta: optics,
  });
  await tag(b, {
    difficulty: 'easy',
    seconds: 40,
    ncert: 'NCERT Class 11 Physics, 2.3 (the question applies this idea)',
    meta: motion,
  });
  await tag(hard, {
    difficulty: 'hard',
    seconds: 150,
    ncert: 'NCERT Class 12 Physics, 9.6',
    meta: optics,
  });
  await tag(easy, {
    difficulty: 'easy',
    seconds: 20,
    ncert: 'NCERT Class 12 Physics, 9.4',
    meta: optics,
  });
  await tag(mockId, {
    difficulty: 'hard',
    seconds: 300,
    ncert: 'NCERT Class 12 Physics, 9.1',
    meta: optics,
  });
});

describe('NEET year analysis', () => {
  it('counts the paper and compares it with the year before', async () => {
    const res = await call('/neet/pyq/2020/analysis');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<h1>NEET 2020 paper analysis</h1>');
    expect(html).toContain('3 questions: Physics 3, Chemistry 0, Biology 0.');
    expect(html).toContain('0 questions came from Class 11 chapters and 3 from Class 12');
    expect(html).toContain('What changed from NEET 2019');
    expect(html).toContain('href="/neet/pyq/physics/ray-optics"');
    expect(html).toContain('href="/neet/pyq/2019/analysis"');
  });

  it('shows the hardest questions first, never a mock test question', async () => {
    const html = await (await call('/neet/pyq/2020/analysis')).text();
    expect(html).toContain('A very hard lens question');
    expect(html.indexOf('A very hard lens question')).toBeLessThan(
      html.indexOf('An easy lens question'),
    );
    expect(html).not.toContain('A mock-only question');
  });

  it('is not found for a year without a paper, and leaves the subject pages alone', async () => {
    expect((await call('/neet/pyq/1999/analysis')).status).toBe(404);
    expect((await call('/neet/pyq/2020/physics')).status).toBe(200);
  });
});
