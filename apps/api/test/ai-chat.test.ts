import { env } from 'cloudflare:workers';
import type { ChatEvent, ChatResponse, ChatsResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { call, callAs, type ErrorJson, seed, sessionFor } from './support';

/** The teacher AI chat, with the fake model (AI_FAKE=1 in vitest.config.ts). */

const teacher = seed.users.aTeacher;
const colleague = seed.users.both;
const school = seed.schoolA;
const base = `/api/schools/${school}/chats`;
const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare('update ai_budgets set monthly_limit_micros = 5000000 where school_id = ?').bind(
      school,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, raw_text, created_at)
       values (?, 's', 'c', ?, 'Photosynthesis in Higher Plants', 'Biology', ?, '2026')`,
    ).bind(
      chapter,
      kb,
      'Plants make food by photosynthesis.\n\nChlorophyll absorbs light in the chloroplast.\n\nThe Calvin cycle fixes carbon dioxide.',
    ),
  ]);
});

/** Asks and reads the whole NDJSON stream. */
async function ask(userId: string, chatId: string, body: Record<string, unknown>) {
  const res = await call(`${base}/${chatId}/ask`, {
    method: 'POST',
    body,
    session: await sessionFor(userId),
  });
  const text = await res.text();
  if (!res.headers.get('content-type')?.includes('ndjson')) {
    return { status: res.status, events: [] as ChatEvent[], error: JSON.parse(text) as ErrorJson };
  }
  const events = text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ChatEvent);
  return { status: res.status, events, error: null };
}

const answerOf = (events: ChatEvent[]) =>
  events.map((e) => (e.type === 'delta' ? e.text : '')).join('');

describe('ai chat', () => {
  const chatId = id();

  it('starts a chat grounded in a chapter, streams the answer and saves it', async () => {
    const r = await ask(teacher, chatId, {
      question: 'Explain photosynthesis for class 11',
      chapterId: chapter,
    });
    expect(r.status).toBe(200);
    const first = r.events[0];
    expect(first?.type).toBe('chat');
    if (first?.type === 'chat') {
      expect(first.chat.title).toBe('Explain photosynthesis for class 11');
      expect(first.chapterName).toBe('Photosynthesis in Higher Plants');
    }
    expect(answerOf(r.events)).toContain('[C1]');
    const done = r.events.at(-1);
    expect(done).toMatchObject({ type: 'done', stopped: false });

    const list = await callAs<z.infer<typeof ChatsResponse>>(teacher, base);
    expect(list.body.chats.map((c) => c.id)).toContain(chatId);

    const usage = await env.DB.prepare(
      `select (select count(*) from ai_usage where school_id = ?1 and task = 'chat') used,
              (select spent_micros from ai_spend where school_id = ?1) spent,
              (select reserved_micros from ai_spend where school_id = ?1) reserved`,
    )
      .bind(school)
      .first<{ used: number; spent: number; reserved: number }>();
    expect(usage?.used).toBe(1);
    expect(usage?.spent).toBeGreaterThan(0);
    expect(usage?.reserved).toBe(0);
  });

  it('continues the chat and returns the whole conversation', async () => {
    const r = await ask(teacher, chatId, { question: 'Now give three MCQs' });
    expect(r.events.at(-1)?.type).toBe('done');
    const chat = await callAs<z.infer<typeof ChatResponse>>(teacher, `${base}/${chatId}`);
    expect(chat.body.chat.chapterName).toBe('Photosynthesis in Higher Plants');
    expect(chat.body.messages.map((m) => m.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
    ]);
    expect(chat.body.messages[3]?.content).toContain('Now give three MCQs');
  });

  it('keeps chats private, even from colleagues in the same school', async () => {
    const read = await callAs<ErrorJson>(colleague, `${base}/${chatId}`);
    expect(read.status).toBe(404);
    const reuse = await ask(colleague, chatId, { question: 'Hijack' });
    expect(reuse.status).toBe(404);
    expect(reuse.error?.error.code).toBe('chat_not_found');
    const list = await callAs<z.infer<typeof ChatsResponse>>(colleague, base);
    expect(list.body.chats).toEqual([]);
  });

  it('refuses students and unknown chapters', async () => {
    const student = await ask(seed.users.aStudent, id(), { question: 'Hi' });
    expect(student.status).toBe(403);
    const chapterless = await ask(teacher, id(), { question: 'Hi', chapterId: id() });
    expect(chapterless.error?.error.code).toBe('chapter_not_found');
  });

  it("stops when the school's allowance is used up, saving nothing", async () => {
    await env.DB.prepare('update ai_budgets set monthly_limit_micros = 1 where school_id = ?')
      .bind(school)
      .run();
    const newChat = id();
    const r = await ask(teacher, newChat, { question: 'One more?' });
    expect(r.status).toBe(429);
    expect(r.error?.error.code).toBe('ai_budget_exhausted');
    const saved = await env.DB.prepare('select count(*) n from ai_chats where id = ?')
      .bind(newChat)
      .first<{ n: number }>();
    expect(saved?.n).toBe(0);
    await env.DB.prepare('update ai_budgets set monthly_limit_micros = 5000000 where school_id = ?')
      .bind(school)
      .run();
  });

  it('renames, pins and deletes a chat with its messages', async () => {
    const renamed = await callAs(teacher, `${base}/${chatId}`, {
      method: 'PATCH',
      body: { title: 'Photosynthesis plan', pinned: true },
    });
    expect(renamed.status).toBe(200);
    const list = await callAs<z.infer<typeof ChatsResponse>>(teacher, base);
    expect(list.body.chats[0]).toMatchObject({ title: 'Photosynthesis plan', pinned: true });
    const del = await callAs(teacher, `${base}/${chatId}`, { method: 'DELETE' });
    expect(del.status).toBe(200);
    const left = await env.DB.prepare('select count(*) n from ai_messages where chat_id = ?')
      .bind(chatId)
      .first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});
