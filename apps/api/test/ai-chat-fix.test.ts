import { createExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION, section } from '../src/ai/prompt';
import { app } from '../src/app';
import { ask } from './ai-agent-actions-support';
import { buildRequest, seed, sessionFor } from './support';

/**
 * The chat asked for "a question paper": list_chapters must understand
 * "Class 11", "Biology" and words in a query the way the bank names them
 * ("Plus 1", Botany and Zoology), say what the school has when nothing
 * matches or that it has no bank at all, and the loop must not repeat a
 * failing write with made-up chapter ids.
 */

const id = () => crypto.randomUUID();
const kb = id();
const privateKb = id();
const CHAPTERS: [string, string, string][] = [
  ['Units and Measurement', 'Physics', 'Plus 1'],
  ['Laws of Motion', 'Physics', 'Plus 1'],
  ['Ray Optics', 'Physics', 'Plus 2'],
  ['Some Basic Concepts', 'Chemistry', 'Plus 1'],
  ['Plant Kingdom', 'Botany', 'Plus 1'],
  ['Animal Kingdom', 'Zoology', 'Plus 1'],
  ['Human Reproduction', 'Zoology', 'Plus 2'],
  ['Calculus basics', 'Mathematics', 'Degree 1st year'],
];

async function seedBank() {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 90000000 where school_id in (?, ?)',
    ).bind(seed.schoolA, seed.schoolB),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'IISER', '2026', 1), (?, 'Beta only', '2026', 0)`,
    ).bind(kb, privateKb),
    env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)').bind(
      seed.schoolB,
      privateKb,
    ),
    ...CHAPTERS.map(([name, subject, klass], i) =>
      env.DB.prepare(
        `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, chapter_number, created_at)
         values (?, 's', 'c', ?, ?, ?, ?, ?, '2026')`,
      ).bind(id(), kb, name, subject, klass, i + 1),
    ),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, created_at)
       values (?, 's', 'c', ?, 'Secret Physics', 'Physics', 'Plus 1', '2026')`,
    ).bind(id(), privateKb),
  ]);
}

const listed = async (args: Record<string, unknown>, schoolId = seed.schoolA) => {
  const r = await ask(
    [['list_chapters', args]],
    schoolId === seed.schoolA ? seed.users.aTeacher : seed.users.bTeacher,
    schoolId,
  );
  return r.steps[0];
};

describe('list_chapters for a vague paper request', () => {
  it('says plainly that a school with no question bank has none, without failing silently', async () => {
    await env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 90000000 where school_id = ?',
    )
      .bind(seed.schoolA)
      .run();
    const r = await ask([['list_chapters', {}]]);
    expect(r.steps[0]).toMatchObject({
      name: 'list_chapters',
      ok: false,
      error: 'no_question_bank',
    });
  });

  it('matches class aliases both ways: Class 11, XI, 11th, +1 and Plus One are "Plus 1"', async () => {
    await seedBank();
    for (const className of [
      'Class 11',
      'XI',
      '11th',
      '+1',
      'Plus One',
      'first year PU',
      'Plus 1',
    ]) {
      expect(await listed({ className }), className).toMatchObject({ ok: true, count: 5 });
    }
    for (const className of ['Class 12', 'XII', '12', '+2', 'Plus Two', 'II PUC']) {
      expect(await listed({ className }), className).toMatchObject({ ok: true, count: 2 });
    }
  });

  it('treats Biology as Botany and Zoology, and Maths as Mathematics', async () => {
    expect(await listed({ subject: 'Biology' })).toMatchObject({ count: 3 });
    expect(await listed({ subject: 'Biology', className: 'Class 12' })).toMatchObject({ count: 1 });
    expect(await listed({ subject: 'Maths' })).toMatchObject({ count: 1 });
  });

  it('reads a free-text query as subject, class and chapter words, and shows the filter used', async () => {
    const physics = await listed({ query: 'Physics' });
    expect(physics).toMatchObject({ ok: true, count: 3, detail: 'subject Physics' });
    expect(await listed({ query: 'Class 11' })).toMatchObject({ count: 5, detail: 'class 11' });
    const both = await listed({ query: 'class 11 physics' });
    expect(both?.count).toBe(2);
    expect(both?.detail).toContain('subject physics');
    expect(both?.detail).toContain('class 11');
    expect(await listed({ query: 'optics' })).toMatchObject({ count: 1, detail: '"optics"' });
    expect(await listed({ query: 'kingdom plus 1' })).toMatchObject({ count: 2 });
    expect(await listed({})).toMatchObject({ count: CHAPTERS.length, detail: 'all chapters' });
  });

  it('offers the school’s classes and subjects when nothing matches', async () => {
    const r = await ask([['list_chapters', { subject: 'History' }]]);
    expect(r.steps[0]).toMatchObject({ ok: true, count: 0 });
    const text = await answerOf([['list_chapters', { subject: 'History' }]]);
    expect(text).toContain('Classes: Degree 1st year,Plus 1,Plus 2.');
  });

  it("never lists another school's private chapters", async () => {
    expect(await listed({ query: 'secret' })).toMatchObject({ count: 0 });
    expect(await listed({ query: 'secret' }, seed.schoolB)).toMatchObject({ count: 1 });
  });
});

/** The streamed answer text of a question to the fake model. */
async function answerText(question: string) {
  const res = await app.fetch(
    buildRequest(`/api/schools/${seed.schoolA}/chats/${id()}/ask`, {
      method: 'POST',
      body: { question },
      session: await sessionFor(seed.users.aTeacher),
    }),
    { ...env, AI_LIMITER: { limit: async () => ({ success: true }) } },
    createExecutionContext(),
  );
  return (await res.text())
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { type: string; text?: string })
    .map((e) => (e.type === 'delta' ? e.text : ''))
    .join('');
}

const answerOf = (calls: [string, Record<string, unknown>][]) =>
  answerText(
    `For my school: ${calls.map(([n, a]) => `[[tool:${n} ${JSON.stringify(a)}]]`).join(' ')}`,
  );

describe('a failing write', () => {
  it('tells the model to use list_chapters, and is not run again when repeated', async () => {
    const bogus = { chapters: [{ chapterId: 'made-up-id', count: 5 }] };
    const once = await ask([['create_class_test', bogus]]);
    expect(once.steps[0]).toMatchObject({ ok: false, error: 'chapter_not_found' });
    expect(once.card).toBeUndefined();

    const text = await answerText(
      `Make a paper [[loop:create_class_test ${JSON.stringify(bogus)}]]`,
    );
    // One failed call, then the repeat was refused and the model had to answer.
    expect(text).toContain('Errors: chapter_not_found, repeated_failure.');
    const loop = await ask([
      ['create_class_test', bogus],
      ['create_class_test', bogus],
      ['create_class_test', bogus],
    ]);
    expect(loop.steps).toHaveLength(1);
  });

  it('asks the teacher about class, subject and chapters instead of guessing', () => {
    const agent = section('agent');
    expect(PROMPT_VERSION).toBe('chat-11');
    expect(agent).toContain('do not guess');
    expect(agent).toContain('which class, subject and chapters');
    expect(agent).toContain('"Plus 1"');
    expect(agent).toContain('no question bank');
    expect(agent).not.toContain('Do not ask questions back first');
  });
});
