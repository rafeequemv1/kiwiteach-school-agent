import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  IAT_CHAPTER_TESTS,
  IAT_FULL_MOCKS,
  IAT_SUBJECT_TESTS,
  IAT_TESTS,
  iatChapterTest,
  iatTestHref,
  isIatPdf,
} from '../src/lib/iat-tests';
import { call, callAs, seed } from './support';

const mock = IAT_FULL_MOCKS[0] as (typeof IAT_FULL_MOCKS)[number];
const SUBJECTS = ['biology', 'chemistry', 'mathematics', 'physics'];

async function insertOwn(id: string, n: number, o: { source?: string; set?: string } = {}) {
  const options = JSON.stringify(['A', 'B', 'C', 'D'].map((label) => ({ label, text: label })));
  const meta = JSON.stringify({
    upload_set: o.set ?? 'kt-iat-bank-1',
    chapter: `Chapter ${n}`,
    chapter_slug: `chapter-${n}`,
  });
  await env.DB.batch([
    env.DB.prepare(
      `insert into questions (id, exam_id, subject, stem, options, answer, explanation, source, status, meta)
       select ?, id, ?, ?, ?, '{"index":1}', ?, ?, 'verified', ? from exams where slug = 'iiser-iat'`,
    ).bind(
      id,
      SUBJECTS[Math.floor((n - 1) / 15)] ?? 'biology',
      `Mock question ${n}`,
      options,
      `Reason ${n}`,
      o.source ?? 'kiwiteach',
      meta,
    ),
    env.DB.prepare(
      `insert into question_exams (question_id, exam_id) select ?, id from exams where slug = 'iiser-iat'`,
    ).bind(id),
  ]);
}

beforeAll(async () => {
  await Promise.all(mock.ids.map((id, i) => insertOwn(id, i + 1)));
});

describe('the IAT mock test series', () => {
  it('has full mocks, subject tests and a test per chapter, with no question twice', () => {
    expect(IAT_FULL_MOCKS).toHaveLength(10);
    expect(IAT_SUBJECT_TESTS).toHaveLength(16);
    expect(IAT_CHAPTER_TESTS).toHaveLength(104);
    for (const t of IAT_FULL_MOCKS) expect(t.ids).toHaveLength(60);
    for (const t of IAT_SUBJECT_TESTS) expect(t.ids).toHaveLength(15);
    for (const t of IAT_CHAPTER_TESTS) expect(t.ids.length).toBeGreaterThanOrEqual(8);
    const ids = IAT_TESTS.flatMap((t) => t.ids);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of IAT_TESTS) expect(t.slug.length).toBeLessThanOrEqual(80);
  });

  it('gives a chapter its test and knows its PDFs', () => {
    const t = iatChapterTest('physics', 'gravitation');
    expect(iatTestHref(t?.slug ?? '')).toBe(
      '/iiser/mock-test/start#test=iat-chapter-physics-gravitation',
    );
    expect(isIatPdf('iat-mock-test-book')).toBe(true);
    expect(isIatPdf('iat-chapter-physics-gravitation')).toBe(false);
  });
});

describe('IAT test questions', () => {
  it('lists the tests without question ids', async () => {
    const list = (await (await call('/api/public/iat-tests')).json()) as Record<string, unknown>[];
    expect(list[0]).toMatchObject({ slug: 'iat-full-mock-1', question_count: 60, minutes: 180 });
    expect(list[0]).not.toHaveProperty('ids');
  });

  it('opens the first ten to visitors and the whole test after sign-in', async () => {
    const res = await call('/api/public/iat-tests/iat-full-mock-1/preview');
    const open = (await res.json()) as Record<string, unknown>[];
    expect(open).toHaveLength(10);
    expect(open[0]).toMatchObject({
      question_text: 'Mock question 1',
      subject_name: 'Biology',
      chapter_name: 'Chapter 1',
      correct_index: 1,
      year: null,
    });
    expect((await call('/api/content/iat-tests/iat-full-mock-1')).status).toBe(401);
    const { body } = await callAs<unknown[]>(
      seed.users.aStudent,
      '/api/content/iat-tests/iat-full-mock-1',
    );
    expect(body).toHaveLength(60);
    expect((await call('/api/public/iat-tests/nope/preview')).status).toBe(404);
  });

  it('never sends a bought question, even under an id of the series', async () => {
    const t = IAT_FULL_MOCKS[1] as (typeof IAT_FULL_MOCKS)[number];
    await insertOwn(t.ids[0] as string, 1, { source: 'import' });
    await insertOwn(t.ids[1] as string, 2, { set: 'vendor-b1-figures' });
    const res = await call(`/api/public/iat-tests/${t.slug}/preview`);
    expect(await res.json()).toEqual([]);
  });

  it('keeps PDFs behind sign-in', async () => {
    await env.FILES.put('mock-pdf/iat-full-mock-1.pdf', '%PDF-1.4');
    expect((await call('/api/content/iat-pdf/iat-full-mock-1')).status).toBe(401);
    const ok = await callAs(seed.users.aStudent, '/api/content/iat-pdf/nope');
    expect(ok.status).toBe(404);
  });

  it('notes the test in the history under the IAT', async () => {
    const { status } = await callAs(seed.users.aStudent, '/api/me/tests', {
      method: 'POST',
      body: JSON.stringify({ kind: 'mock', slug: 'iat-full-mock-1' }),
      headers: { 'content-type': 'application/json' },
    });
    expect(status).toBe(201);
    const row = await env.DB.prepare(
      `select kind, exam, question_count n from test_attempts where test_key = 'iat-full-mock-1'`,
    ).first();
    expect(row).toEqual({ kind: 'mock', exam: 'iiser-iat', n: 60 });
  });
});

describe('IAT mock test pages', () => {
  const text = async (path: string) => {
    const res = await call(path);
    expect(res.status, path).toBe(200);
    return res.text();
  };

  it('answer each search with its own page, title and canonical', async () => {
    const paths = [
      '/iiser/mock-test',
      '/iiser/mock-test/1',
      '/iiser/mock-test/chapter-wise',
      '/iiser/mock-test/book',
    ];
    const titles = new Set<string>();
    for (const p of paths) {
      const html = await text(p);
      expect(html).toContain(`<link rel="canonical" href="https://www.kiwiteach.com${p}">`);
      const title = html.match(/<title>([^<]+)/)?.[1] ?? '';
      expect(title.length, title).toBeLessThanOrEqual(62);
      titles.add(title);
      const description = html.match(/name="description" content="([^"]+)/)?.[1] ?? '';
      expect(description.length, description).toBeLessThanOrEqual(165);
      // Never passed off as real papers.
      expect(html).toContain('not questions from a real IAT paper');
    }
    expect(titles.size).toBe(paths.length);
  });

  it('link every test and show only the open questions of a mock', async () => {
    const all = await text('/iiser/mock-test/chapter-wise');
    for (const t of [...IAT_CHAPTER_TESTS, ...IAT_SUBJECT_TESTS]) {
      expect(all).toContain(`"${iatTestHref(t.slug)}"`);
    }
    const one = await text('/iiser/mock-test/1');
    expect(one).toContain('Reason 10');
    expect(one).not.toContain('Mock question 11');
    expect((await call('/iiser/mock-test/11')).status).toBe(404);
  });
});
