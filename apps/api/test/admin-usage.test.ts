import { env } from 'cloudflare:workers';
import type { AdminChatResponse, AdminChatsResponse, TestHistoryResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { NEET_MOCKS } from '../src/lib/neet-mocks';
import { callAs, seed, sessionFor } from './support';

/** Test history and everyone's AI chats, for operators only. */

const operator = crypto.randomUUID();
const reviewer = crypto.randomUUID();
const student = crypto.randomUUID();
const other = crypto.randomUUID();
const chatId = crypto.randomUUID();
const mock = NEET_MOCKS[0] as (typeof NEET_MOCKS)[number];

beforeAll(async () => {
  for (const id of [operator, reviewer, student, other]) await sessionFor(id);
  await env.DB.batch([
    env.DB.prepare(
      "insert into platform_roles (user_id, role) values (?, 'operator'), (?, 'reviewer')",
    ).bind(operator, reviewer),
    env.DB.prepare(
      "insert or ignore into exams (id, slug, name) values (?, 'neet', 'NEET (UG)')",
    ).bind(crypto.randomUUID()),
    env.DB.prepare(
      "insert into ai_chats (id, school_id, user_id, title) values (?, ?, ?, 'Photosynthesis 100%')",
    ).bind(chatId, seed.schoolA, seed.users.aTeacher),
    env.DB.prepare(
      "insert into ai_messages (chat_id, user_id, role, content) values (?1, ?2, 'user', 'Hello'), (?1, ?2, 'assistant', 'Hi there')",
    ).bind(chatId, seed.users.aTeacher),
  ]);
});

const start = (user: string, body: unknown) =>
  callAs<{ attemptId: string }>(user, '/api/me/tests', { method: 'POST', body });
const finish = (user: string, id: string, body: unknown) =>
  callAs(user, `/api/me/tests/${id}/finish`, { method: 'POST', body });
const history = async (query = '') =>
  (await callAs<z.infer<typeof TestHistoryResponse>>(operator, `/api/admin/test-history${query}`))
    .body;

describe('test history', () => {
  it('keeps opened and submitted tests and shows them by exam and person', async () => {
    const opened = await start(student, { kind: 'mock', slug: mock.slug });
    expect(opened.status).toBe(201);
    const pyq = { kind: 'pyq', exam: 'neet', year: 2024, paper: 'Code Q1', questionCount: 200 };
    expect((await start(student, pyq)).status).toBe(201);

    const result = { correct: 100, wrong: 20, durationSeconds: 5400 };
    const id = opened.body.attemptId;
    expect((await finish(other, id, result)).status).toBe(404);
    expect((await finish(student, id, { ...result, wrong: 200 })).status).toBe(404);
    expect((await finish(student, id, result)).status).toBe(200);
    // A result is saved once.
    expect((await finish(student, id, { ...result, correct: 180, wrong: 0 })).status).toBe(404);

    const all = await history();
    expect(all.totals).toEqual({ started: 2, submitted: 1, people: 1, week: 2 });
    expect(all.exams).toEqual([{ id: 'neet', name: expect.any(String), count: 2 }]);
    expect(all.attempts.find((a) => a.id === id)).toMatchObject({
      userId: student,
      title: mock.title,
      correct: 100,
      wrong: 20,
      score: 380,
      maxScore: mock.ids.length * 4,
      durationSeconds: 5400,
    });
    const papers = await history('?kind=pyq&exam=neet&q=2024');
    expect(papers.total).toBe(1);
    expect(papers.attempts[0]).toMatchObject({ submittedAt: null, score: null });
    expect((await history(`?q=${other}`)).total).toBe(0);
  });

  it('refuses unknown tests', async () => {
    expect((await start(student, { kind: 'mock', slug: 'nope' })).status).toBe(404);
    const pyq = { kind: 'pyq', exam: 'nope', year: 2024, questionCount: 10 };
    expect((await start(student, pyq)).status).toBe(404);
    expect((await start(student, { kind: 'mock' })).status).toBe(400);
  });
});

describe('AI chats for operators', () => {
  it('lists and opens anyone’s chat', async () => {
    type List = z.infer<typeof AdminChatsResponse>;
    const list = (await callAs<List>(operator, '/api/admin/ai-chats?q=photosynthesis')).body;
    expect(list.total).toBe(1);
    expect(list.chats[0]).toMatchObject({ id: chatId, userId: seed.users.aTeacher, messages: 2 });
    type One = z.infer<typeof AdminChatResponse>;
    const one = (await callAs<One>(operator, `/api/admin/ai-chats/${chatId}`)).body;
    expect(one.messages.map((m) => m.content)).toEqual(['Hello', 'Hi there']);
    expect(one.truncated).toBe(false);
    const gone = await callAs(operator, `/api/admin/ai-chats/${crypto.randomUUID()}`);
    expect(gone.status).toBe(404);
  });

  it('is closed to everyone else', async () => {
    const paths = [
      '/api/admin/ai-chats',
      `/api/admin/ai-chats/${chatId}`,
      '/api/admin/test-history',
    ];
    for (const user of [reviewer, student, seed.users.aOwner]) {
      for (const path of paths) expect((await callAs(user, path)).status).toBe(403);
    }
  });
});
