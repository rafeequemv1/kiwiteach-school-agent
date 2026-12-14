import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { ApprovalCard, ChatEvent } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { buildRequest, call, callAs, type ErrorJson, seed, sessionFor } from './support';

/**
 * The agent's live answer: steps as they run, the answer streamed, Stop, and
 * follow-ups ("make it 3 questions") acting on the test the chat just made.
 */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const base = `/api/schools/${school}/chats`;
const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?',
    ).bind(school),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Physics', 'Class 12', '2026')`,
    ).bind(chapter, kb),
    ...Array.from({ length: 6 }, (_, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(id(), chapter, `Lens question ${i + 1}`),
    ),
  ]);
});

async function ask(question: string, chatId = id()) {
  const res = await call(`${base}/${chatId}/ask`, {
    method: 'POST',
    body: { question },
    session: await sessionFor(teacher),
  });
  const events = (await res.text())
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatEvent);
  return { chatId, events };
}

const textOf = (events: ChatEvent[]) =>
  events.map((e) => (e.type === 'delta' ? e.text : '')).join('');
const cardOf = (events: ChatEvent[]) =>
  (events.find((e) => e.type === 'approval') as { approval: ApprovalCard } | undefined)?.approval;
const approve = (chatId: string, token: string) =>
  callAs<ErrorJson & { result: Record<string, unknown> }>(teacher, `${base}/${chatId}/approve`, {
    method: 'POST',
    body: { token },
  });

describe('ai agent, live', () => {
  it('sends each step as it starts and ends, then streams the answer in pieces', async () => {
    const r = await ask('Make a class test on optics');
    const kinds = r.events.map((e) =>
      e.type === 'step' || e.type === 'step_done' ? `${e.type}:${e.step.name}` : e.type,
    );
    const at = (k: string) => kinds.indexOf(k);
    expect(kinds[0]).toBe('chat');
    expect(at('step:list_chapters')).toBeLessThan(at('step_done:list_chapters'));
    expect(at('step_done:list_chapters')).toBeLessThan(at('step:create_class_test'));
    expect(at('step:create_class_test')).toBeLessThan(at('approval'));
    expect(at('approval')).toBeLessThan(at('delta'));
    expect(kinds.at(-1)).toBe('done');
    // The answer arrives token by token, after the steps.
    expect(kinds.filter((k) => k === 'delta').length).toBeGreaterThan(2);
    expect(kinds.lastIndexOf('step_done:create_class_test')).toBeLessThan(at('delta'));
    // The running step says what it was asked for: "Picking 1 question".
    const running = r.events.find((e) => e.type === 'step' && e.step.name === 'create_class_test');
    expect(running).toMatchObject({ running: true, hint: { count: 1, detail: 'Agent test' } });
    expect(r.events).not.toContainEqual(expect.objectContaining({ type: 'step', running: false }));
  });

  it('takes back streamed text that turns out to be a written tool call', async () => {
    const r = await ask('How many classes do we have? [[written:list_classes]]');
    const kinds = r.events.map((e) => e.type);
    expect(kinds).toContain('reset');
    expect(kinds.indexOf('reset')).toBeLessThan(kinds.indexOf('step_done'));
    // Never showed the call itself.
    expect(textOf(r.events)).not.toContain('list_classes()');
    const after = r.events.slice(kinds.indexOf('reset'));
    expect(textOf(after)).toBe('**Done.** I used list_classes.');
    const saved = await env.DB.prepare(
      `select content from ai_messages where chat_id = ? and role = 'assistant'`,
    )
      .bind(r.chatId)
      .first<{ content: string }>();
    expect(saved?.content).toBe('**Done.** I used list_classes.');
  });

  it('stops when the teacher presses Stop mid-answer and keeps what was shown', async () => {
    const chatId = id();
    const ctx = createExecutionContext();
    const req = buildRequest(`${base}/${chatId}/ask`, {
      method: 'POST',
      body: { question: `How many classes? [[tool:list_classes]] ${'Tell me more. '.repeat(30)}` },
      session: await sessionFor(teacher),
    });
    const res = await app.fetch(req, env, ctx);
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let seen = '';
    while (!seen.includes('"type":"delta"')) {
      const { value, done } = await reader.read();
      if (done) break;
      seen += decoder.decode(value);
    }
    await reader.cancel();
    await waitOnExecutionContext(ctx);
    const saved = await env.DB.prepare(
      `select content, stopped from ai_messages where chat_id = ? and role = 'assistant'`,
    )
      .bind(chatId)
      .first<{ content: string; stopped: number }>();
    expect(saved?.stopped).toBe(1);
    expect(saved?.content.length ?? 0).toBeLessThan('**Done.** I used list_classes.'.length);
  });

  it('acts on the test it just made for follow-ups, and keeps them with the agent', async () => {
    const r = await ask('Make a class test on optics');
    const made = await approve(r.chatId, cardOf(r.events)?.token ?? '');
    const testId = String(made.body.result.testId);

    // "make it 3 questions": edit_class_test on that test, adding 2.
    const grow = await ask('make it 3 questions', r.chatId);
    const growCard = cardOf(grow.events);
    expect(growCard).toMatchObject({ tool: 'edit_class_test', name: 'Agent test' });
    expect(grow.events.some((e) => e.type === 'step' && e.step.name === 'list_class_tests')).toBe(
      false,
    );
    const grown = await approve(r.chatId, growCard?.token ?? '');
    expect(grown.body.result).toMatchObject({ kind: 'change', id: testId, count: 3 });

    // Not about the school's data by its words: it stays with the agent and renames the test.
    const rename = await ask('change the name to Unit Test 1', r.chatId);
    expect(cardOf(rename.events)).toMatchObject({
      tool: 'edit_class_test',
      change: { rename: 'Unit Test 1' },
    });

    const when = await ask('schedule it for Friday', r.chatId);
    const card = cardOf(when.events);
    expect(card).toMatchObject({ tool: 'schedule_class_test', scheduledOn: '2030-01-11' });
    const done = await approve(r.chatId, card?.token ?? '');
    expect(done.body.result).toMatchObject({ testId });
  });

  it('does not follow up on a test from another chat', async () => {
    const r = await ask('Make a class test on optics');
    await approve(r.chatId, cardOf(r.events)?.token ?? '');
    const other = await ask('make it 3 questions');
    expect(cardOf(other.events)?.tool).not.toBe('edit_class_test');
  });
});
