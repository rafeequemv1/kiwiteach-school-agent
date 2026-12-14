import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { call, callAs, seed, sessionFor } from './support';
import { insertPyq } from './support-pyq';

const now = new Date().toISOString();
const dbId = crypto.randomUUID();
const freeTest = crypto.randomUUID();
const paidTest = crypto.randomUUID();
const questionIds = [1, 2, 3, 4].map(() => crypto.randomUUID());

beforeAll(async () => {
  const test = (id: string, slug: string, tier: string) =>
    env.DB.prepare(
      `insert into b2c_mock_tests (id, slug, database_id, title, duration_minutes, question_count,
         marks_correct, marks_wrong, marks_unattempted, access_tier, is_published, sort_order,
         created_at, updated_at)
       values (?, ?, ?, ?, 180, 4, 4, -1, 0, ?, 1, 1, ?, ?)`,
    ).bind(id, slug, dbId, slug, tier, now, now);
  await env.DB.batch([
    env.DB.prepare(
      `insert into b2c_mock_databases (id, slug, name, sort_order, is_active, created_at, updated_at)
       values (?, 'neet', 'NEET', 1, 1, ?, ?)`,
    ).bind(dbId, now, now),
    test(freeTest, 'free-mock-01', 'free'),
    test(paidTest, 'paid-mock-01', 'paid'),
    ...questionIds.map((id, i) =>
      env.DB.prepare(
        `insert into b2c_mock_test_questions (id, mock_test_id, sort_order, stem_html, options,
           correct_key, created_at, updated_at)
         values (?, ?, ?, ?, ?, 'b', ?, ?)`,
      ).bind(id, freeTest, i + 1, `<p>Q${i + 1}</p>`, '[{"key":"a"},{"key":"b"}]', now, now),
    ),
  ]);
  // Past papers in the question store: two 2012 questions, one 2013; a draft
  // question and a draft paper that students never see.
  await insertPyq({ year: 2012, number: 2, stem: 'PYQ 1', sampleKey: 1 / 3 });
  await insertPyq({ year: 2012, number: 1, stem: 'PYQ 0', sampleKey: 0 });
  await insertPyq({ year: 2012, number: 3, stem: 'Draft PYQ', status: 'draft' });
  await insertPyq({ year: 2013, number: 1, stem: 'PYQ 2', sampleKey: 2 / 3 });
  await insertPyq({ year: 2014, number: 1, stem: 'Unpublished', paperStatus: 'draft' });
});

describe('public exam content', () => {
  it('lists mock databases and tests without signing in, cacheably', async () => {
    const res = await call('/api/public/mock-databases');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('max-age');
    expect(await res.json()).toEqual([
      { id: dbId, slug: 'neet', name: 'NEET', description: null, sort_order: 1 },
    ]);
    const tests = (await (await call(`/api/public/mock-databases/${dbId}/tests`)).json()) as {
      slug: string;
      is_published: boolean;
    }[];
    expect(tests.map((t) => t.slug).sort()).toEqual(['free-mock-01', 'paid-mock-01']);
    expect(tests[0]?.is_published).toBe(true);
    const bySlug = (await (await call('/api/public/mock-tests/free-mock-01')).json()) as {
      id: string;
    };
    expect(bySlug.id).toBe(freeTest);
  });

  it('previews only the first three questions, and never the answer key', async () => {
    const res = await call(`/api/public/mock-tests/${freeTest}/preview`);
    const rows = (await res.json()) as { stem_html: string; options: unknown[] }[];
    expect(rows.map((r) => r.stem_html)).toEqual(['<p>Q1</p>', '<p>Q2</p>', '<p>Q3</p>', '']);
    expect(rows[3]?.options).toEqual([]);
    expect(JSON.stringify(rows)).not.toContain('correct_key');
  });

  it('counts past-paper questions by year for everyone', async () => {
    const res = await call('/api/public/pyq/year-counts?min=2011&max=2026');
    expect(await res.json()).toEqual([
      { year: 2012, question_count: 2 },
      { year: 2013, question_count: 1 },
    ]);
  });
});

describe('signed-in exam content', () => {
  it('needs a session for full papers and full mocks', async () => {
    for (const path of [
      '/api/content/pyq/years/2012',
      `/api/content/mock-tests/${freeTest}/questions`,
    ]) {
      expect((await call(path)).status).toBe(401);
    }
  });

  it('returns a full past paper in paper order, in the row shape the site reads', async () => {
    const { body: rows } = await callAs<Record<string, unknown>[]>(
      seed.users.aStudent,
      '/api/content/pyq/years/2012',
    );
    expect(rows.map((r) => r.question_text)).toEqual(['PYQ 0', 'PYQ 1']);
    expect(rows[0]).toMatchObject({
      options: ['A', 'B', 'C', 'D'],
      choice_a: 'A',
      choice_d: 'D',
      correct_index: 1,
      correct_answer: 'B',
      subject_name: 'Physics',
      question_type: 'mcq',
      year: 2012,
      metadata: { source_question_number: 1 },
    });
    const other = await callAs<unknown[]>(
      seed.users.aStudent,
      '/api/content/pyq/years/2012?exam=jee-main',
    );
    expect(other.body).toEqual([]);
  });

  it('samples practice questions within the filters', async () => {
    const { body: rows } = await callAs<{ year: number }[]>(
      seed.users.aStudent,
      '/api/content/pyq/practice?year=2012&limit=5',
    );
    expect(rows.map((r) => r.year)).toEqual([2012, 2012]);
    const { body: options } = await callAs<{ years: number[]; subjects: string[] }>(
      seed.users.aStudent,
      '/api/content/pyq/filter-options',
    );
    expect(options).toEqual({ years: [2013, 2012], subjects: ['Physics'] });
  });

  it('serves the full free mock without answers, and refuses paid ones', async () => {
    const { body: rows } = await callAs<unknown[]>(
      seed.users.aStudent,
      `/api/content/mock-tests/${freeTest}/questions`,
    );
    expect(rows).toHaveLength(4);
    expect(JSON.stringify(rows)).not.toContain('correct_key');
    const paid = await call(`/api/content/mock-tests/${paidTest}/questions`, {
      session: await sessionFor(seed.users.aStudent),
    });
    expect(paid.status).toBe(404);
  });

  it('scores a submitted mock on the server and keeps the report', async () => {
    const answers = {
      [questionIds[0] as string]: 'b',
      [questionIds[1] as string]: 'B',
      [questionIds[2] as string]: 'a',
    };
    const { status, body: report } = await callAs<Record<string, unknown>>(
      seed.users.aStudent,
      `/api/content/mock-tests/${freeTest}/attempts`,
      { method: 'POST', body: { answers, durationSeconds: 600 } },
    );
    expect(status).toBe(201);
    expect(report).toMatchObject({
      user_id: seed.users.aStudent,
      correct_count: 2,
      wrong_count: 1,
      unattempted_count: 1,
      score: 7,
      max_score: 16,
      status: 'submitted',
    });
    const saved = await env.DB.prepare(
      'select user_id, score from b2c_mock_test_reports where id = ?',
    )
      .bind(report.id)
      .first();
    expect(saved).toEqual({ user_id: seed.users.aStudent, score: 7 });
  });

  it('rejects malformed answers', async () => {
    const res = await call(`/api/content/mock-tests/${freeTest}/attempts`, {
      method: 'POST',
      session: await sessionFor(seed.users.aStudent),
      body: { answers: 'all b' },
    });
    expect(res.status).toBe(400);
  });
});
