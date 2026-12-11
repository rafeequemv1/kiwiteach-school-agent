import { env } from 'cloudflare:workers';
import type {
  MockCatalogResponse,
  MockHistoryResponse,
  MockPaperResponse,
  MockResultResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, seed } from './support';

/** Mock tests inside the app: list, paper without answers, submit, review and history. */

const student = seed.users.aStudent;
const other = seed.users.bStudent;
const id = () => crypto.randomUUID();
const db = id();
const test = id();
const paid = id();
const q1 = id();
const q2 = id();
const q3 = id();
const options = JSON.stringify([
  { key: 'A', html: '$1$' },
  { key: 'B', html: '$2$' },
  { key: 'C', html: '$3$' },
  { key: 'D', html: '$4$' },
]);

beforeAll(async () => {
  const testRow = (tid: string, tier: string, slug: string) =>
    env.DB.prepare(
      `insert into b2c_mock_tests (id, database_id, title, duration_minutes, question_count, marks_correct, marks_wrong, marks_unattempted, access_tier, is_published, sort_order, created_at, updated_at, slug)
       values (?, ?, ?, 60, 3, 4, -1, 0, ?, 1, 1, '2026', '2026', ?)`,
    ).bind(tid, db, `Mock ${slug}`, tier, slug);
  const question = (qid: string, n: number, key: string, subject: string) =>
    env.DB.prepare(
      `insert into b2c_mock_test_questions (id, mock_test_id, sort_order, stem_html, options, correct_key, explanation_html, created_at, updated_at, subject_name)
       values (?, ?, ?, ?, ?, ?, 'Because.', '2026', '2026', ?)`,
    ).bind(qid, test, n, `Question ${n}`, options, key, subject);
  await env.DB.batch([
    env.DB.prepare(
      `insert into b2c_mock_databases (id, slug, name, sort_order, is_active, created_at, updated_at) values (?, ?, 'NEET mocks', 1, 1, '2026', '2026')`,
    ).bind(db, `neet-${db.slice(0, 6)}`),
    testRow(test, 'free', `free-${test.slice(0, 6)}`),
    testRow(paid, 'premium', `paid-${paid.slice(0, 6)}`),
    question(q1, 1, 'B', 'Physics'),
    question(q2, 2, 'C', 'Physics'),
    question(q3, 3, 'A', 'Biology'),
  ]);
});

describe('mock tests in the app', () => {
  let attemptId = '';

  it('lists the free tests only', async () => {
    const res = await callAs<z.infer<typeof MockCatalogResponse>>(student, '/api/mock-tests');
    const group = res.body.groups.find((g) => g.id === db);
    expect(group?.tests.map((t) => t.id)).toEqual([test]);
    expect(group?.tests[0]?.lastAttempt).toBeNull();
  });

  it('serves the paper without answers, and refuses paid tests', async () => {
    const res = await callAs<z.infer<typeof MockPaperResponse>>(student, `/api/mock-tests/${test}`);
    expect(res.body.questions).toHaveLength(3);
    expect(JSON.stringify(res.body)).not.toContain('Because.');
    expect(res.body.questions[0]).not.toHaveProperty('correctIndex');
    expect((await callAs(student, `/api/mock-tests/${paid}`)).status).toBe(404);
  });

  it('scores a submission and shows the review with explanations', async () => {
    const submit = await callAs<{ attemptId: string }>(
      student,
      `/api/mock-tests/${test}/attempts`,
      {
        method: 'POST',
        body: { answers: { [q1]: 1, [q2]: 0 }, durationSeconds: 300 },
      },
    );
    expect(submit.status).toBe(201);
    attemptId = submit.body.attemptId;
    const res = await callAs<z.infer<typeof MockResultResponse>>(
      student,
      `/api/mock-tests/attempts/${attemptId}`,
    );
    expect(res.body.result).toMatchObject({
      score: 3,
      maxScore: 12,
      correct: 1,
      wrong: 1,
      unattempted: 1,
    });
    expect(res.body.subjects).toContainEqual({
      subject: 'Physics',
      correct: 1,
      wrong: 1,
      unattempted: 0,
    });
    expect(res.body.questions.map((q) => q.chosen)).toEqual([1, 0, null]);
    expect(res.body.questions[0]?.explanation).toBe('Because.');
  });

  it('keeps attempts private and in the history', async () => {
    expect((await callAs(other, `/api/mock-tests/attempts/${attemptId}`)).status).toBe(404);
    const history = await callAs<z.infer<typeof MockHistoryResponse>>(
      student,
      '/api/mock-tests/attempts',
    );
    expect(history.body.attempts.map((a) => a.id)).toContain(attemptId);
    const list = await callAs<z.infer<typeof MockCatalogResponse>>(student, '/api/mock-tests');
    const t = list.body.groups.find((g) => g.id === db)?.tests[0];
    expect(t?.lastAttempt?.id).toBe(attemptId);
    expect(t?.attempts).toBe(1);
  });
});
