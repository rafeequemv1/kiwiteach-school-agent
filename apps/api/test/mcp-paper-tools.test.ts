import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { call, callAs, onPlan, seed } from './support';

/** The MCP server's own tools: make a draft paper, and read one in full. */

const { schoolA, schoolB, users } = seed;
const kb = crypto.randomUUID();
const chapter = crypto.randomUUID();
const tokens = new Map<string, string>();

async function tool(userId: string, school: string, name: string, args: unknown) {
  let secret = tokens.get(userId);
  if (!secret) {
    const made = await callAs<{ secret: string }>(userId, `/api/schools/${school}/access-tokens`, {
      method: 'POST',
      body: { name: 'Claude' },
    });
    secret = made.body.secret;
    tokens.set(userId, secret);
  }
  const res = await call('/api/mcp', {
    method: 'POST',
    origin: null,
    headers: { authorization: `Bearer ${secret}` },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
  });
  const { result } = (await res.json()) as {
    result: { isError?: boolean; content: { text: string }[] };
  };
  const text = result.content[0]?.text ?? '';
  return { isError: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
}

beforeAll(async () => {
  await onPlan(schoolA, 'pro');
  await onPlan(schoolB, 'pro');
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Physics', 'Class 12', '2026')`,
    ).bind(chapter, kb),
    ...Array.from({ length: 25 }, (_, i) =>
      env.DB.prepare(
        `insert into questions (id, exam_id, subject, chapter_id, stem, options, answer, explanation, source, status)
         values (?, (select id from exams limit 1), 'physics', ?, ?,
           '[{"label":"A","text":"one"},{"label":"B","text":"two"}]', '{"index":1}', 'Because two.', 'kiwiteach', ?)`,
      ).bind(crypto.randomUUID(), chapter, `Lens question ${i + 1}`, i < 23 ? 'verified' : 'draft'),
    ),
  ]);
});

describe('create_class_test and get_test_questions', () => {
  it('make a draft paper from live questions and read it back in pages', async () => {
    const made = await tool(users.aTeacher, schoolA, 'create_class_test', {
      name: 'From Claude',
      chapters: [{ chapterId: chapter, count: 25 }],
    });
    expect(made.isError, made.text).toBe(false);
    // The two private drafts are never picked.
    expect(made.data).toMatchObject({ name: 'From Claude', questions: 23 });
    expect(made.data.chaptersWithFewerQuestions).toEqual([
      { chapterName: 'Optics', wanted: 25, found: 23 },
    ]);
    const { testId } = made.data;

    const first = await tool(users.aTeacher, schoolA, 'get_test_questions', { testId });
    expect(first.data.questions).toHaveLength(20);
    expect(first.data.nextFrom).toBe(21);
    expect(first.data.questions[0]).toMatchObject({
      n: 1,
      options: { A: 'one', B: 'two' },
      answer: 'B',
      explanation: 'Because two.',
    });
    const last = await tool(users.aTeacher, schoolA, 'get_test_questions', {
      testId,
      from: 21,
      answers: false,
    });
    expect(last.data.questions).toHaveLength(3);
    expect(last.data.nextFrom).toBeNull();
    expect(last.text).not.toContain('Because two.');
    expect(last.data.questions[0].answer).toBeUndefined();

    // Another school cannot read it, whatever the id.
    const outside = await tool(users.bTeacher, schoolB, 'get_test_questions', { testId });
    expect(outside.isError).toBe(true);
    expect(outside.text).not.toContain('Lens');
  });

  it('refuse a huge paper and a chapter that is not there', async () => {
    const chapters = Array.from({ length: 3 }, () => ({
      chapterId: crypto.randomUUID(),
      count: 100,
    }));
    const huge = await tool(users.aTeacher, schoolA, 'create_class_test', { chapters });
    expect(huge.text).toContain('at most 200');
    const missing = await tool(users.aTeacher, schoolA, 'create_class_test', {
      chapters: chapters.slice(0, 1),
    });
    expect(missing.isError).toBe(true);
  });
});
