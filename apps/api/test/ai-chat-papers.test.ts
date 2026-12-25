import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { nudgeFor } from '../src/ai/nudges';
import { runStreamedStep } from '../src/ai/step-stream';
import { parseStep, type StepResult, type ToolSpec } from '../src/ai/tool-calls';
import { CreateArgs } from '../src/ai/tools/write';
import { examIn, partsFor, spread } from '../src/lib/exam-paper';
import { call, callAs, onPlan, seed } from './support';

/** Whole exam papers from the bank, and answers that wrote a call or a paper out as text. */

const { schoolA, users } = seed;
const specs = [{ name: 'create_class_test' }, { name: 'list_chapters' }] as unknown as ToolSpec[];
const names = new Set(specs.map((s) => s.name));
const step = (text: string, more: Partial<StepResult> = {}): StepResult => ({
  text,
  toolCalls: [],
  usage: null,
  ...more,
});
const PAPER = '1. Unit of force?\n(A) N\n(B) J\n\n2. Unit of work?\n(A) N\n(B) J';

describe('exam patterns', () => {
  it('reads the exam a teacher named', () => {
    expect(examIn('full NEET mock')).toBe('NEET');
    expect(examIn('jee mains paper')).toBe('JEE Main');
    expect(examIn('IIT JEE Advanced')).toBe('JEE Advanced');
    expect(examIn('iat sample')).toBe('IISER');
    expect(examIn('class 10 light')).toBeNull();
  });

  it('gives the exam’s own number, or shares out the one asked for', () => {
    const count = (ask: Parameters<typeof partsFor>[0]) =>
      partsFor(ask).reduce((n, p) => n + p.count, 0);
    expect(count({ exam: 'NEET' })).toBe(180);
    expect(count({ exam: 'JEE Main' })).toBe(75);
    expect(count({ exam: 'IISER' })).toBe(60);
    for (const questions of [1, 7, 20, 50, 200]) {
      expect(count({ exam: 'JEE Main', questions })).toBe(questions);
    }
    expect(partsFor({ exam: 'NEET', subjects: ['Biology'] }).map((p) => p.name)).toEqual([
      'Botany',
      'Zoology',
    ]);
    expect(partsFor({ exam: 'JEE Advanced', subjects: ['maths'] }).map((p) => p.name)).toEqual([
      'Mathematics',
    ]);
    expect(() => partsFor({ exam: 'JEE Main', subjects: ['Botany'] })).toThrow();
  });

  it('takes from every chapter in turn', () => {
    const rows = ['a1', 'a2', 'a3', 'b1', 'c1'].map((id) => ({ id, chapter: id[0] ?? '' }));
    expect(spread(rows, 4)).toEqual(['a1', 'b1', 'c1', 'a2']);
    expect(spread(rows, 9)).toHaveLength(5);
  });

  it('needs an exam or chapters', () => {
    expect(CreateArgs.safeParse({}).success).toBe(false);
    expect(CreateArgs.parse({ exam: 'neet ug' }).exam).toBe('NEET');
  });
});

describe('calls and papers written as text', () => {
  it('reads a call whose quotes went wrong', () => {
    const text = '{"name:list_chapters,arguments:{className:Plus 1,subject:Physics"}}';
    expect(parseStep({ response: text }, specs).toolCalls).toMatchObject([
      { name: 'list_chapters', arguments: { className: 'Plus 1', subject: 'Physics' } },
    ]);
  });

  it('never shows a call it cannot read, and asks for it again', async () => {
    let shown = '';
    const text =
      'Here you go.\n{"name": "create_class_test", "arguments": {"chapters": [{"chapterId": ';
    async function* answer() {
      yield text;
      return step(text);
    }
    const io = {
      text: async (piece: string) => {
        shown += piece;
      },
      reset: async () => {
        shown = '';
      },
      gone: () => false,
      deadline: Date.now() + 5000,
    };
    const { step: got } = await runStreamedStep(answer(), [], io, names);
    expect(shown).not.toContain('create_class_test');
    expect(got.brokenCall).toBe(true);
    expect(nudgeFor('make a test', got, [], specs)).toContain('could not be read');
  });

  it('sends a paper made up by the model back to the bank, once it was not tried', () => {
    const ask = 'can you make a full neet test paper';
    expect(nudgeFor(ask, step(PAPER), [], specs)).toContain('create_class_test');
    expect(nudgeFor('write 5 new questions yourself for neet', step(PAPER), [], specs)).toContain(
      'create_class_test',
    );
    expect(nudgeFor('make mcqs from this file', step(PAPER), [], specs)).toBeNull();
    const found = { id: 's0', name: 'search_questions', ok: true, count: 5, detail: null };
    expect(nudgeFor(ask, step(PAPER), [found as never], specs)).toBeNull();
    const failed = { id: 's1', name: 'create_class_test', ok: false, count: null, detail: null };
    expect(nudgeFor(ask, step(PAPER), [failed as never], specs)).toContain('question bank');
    expect(nudgeFor('explain osmosis', step('Water moves.'), [], specs)).toBeNull();
  });
});

const question = (chapter: string, stem: string) =>
  env.DB.prepare(
    `insert into questions (id, exam_id, subject, chapter_id, stem, options, answer, explanation, source, status, question_type)
     values (?, (select id from exams limit 1), 'physics', ?, ?,
       '[{"label":"A","text":"one"},{"label":"B","text":"two"}]', '{"index":1}', 'Because two.', 'kiwiteach', 'verified', 'mcq_single')`,
  ).bind(crypto.randomUUID(), chapter, stem);

describe('a whole paper from the bank', () => {
  let secret = '';
  const make = async (args: unknown) => {
    const res = await call('/api/mcp', {
      method: 'POST',
      origin: null,
      headers: { authorization: `Bearer ${secret}` },
      body: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'create_class_test', arguments: args },
      },
    });
    const { result } = (await res.json()) as {
      result: { isError?: boolean; content: { text: string }[] };
    };
    return { isError: result.isError === true, text: result.content[0]?.text ?? '' };
  };

  beforeAll(async () => {
    await onPlan(schoolA, 'pro');
    const kb = crypto.randomUUID();
    const sql = [
      env.DB.prepare(
        `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'NEET', '2026', 1)`,
      ).bind(kb),
    ];
    for (const subject of ['Physics', 'Chemistry', 'Botany', 'Zoology']) {
      for (const n of [1, 2]) {
        const chapter = crypto.randomUUID();
        sql.push(
          env.DB.prepare(
            `insert into chapters (id, subject_id, subject_name, class_id, class_name, kb_id, kb_name, name, created_at)
             values (?, ?, ?, 'c', 'Plus 1', ?, 'NEET', ?, '2026')`,
          ).bind(chapter, subject, subject, kb, `${subject} ${n}`),
        );
        for (let i = 0; i < 4; i++) sql.push(question(chapter, `${subject} ${n}.${i}`));
      }
    }
    await env.DB.batch(sql);
    const made = await callAs<{ secret: string }>(
      users.aTeacher,
      `/api/schools/${schoolA}/access-tokens`,
      { method: 'POST', body: { name: 'Claude' } },
    );
    secret = made.body.secret;
  });

  it('shares the questions between the subjects', async () => {
    const made = await make({ exam: 'NEET', questions: 8 });
    expect(made.isError).toBe(false);
    const { results } = await env.DB.prepare(
      `select c.subject_name s, count(*) n from class_test_questions t
       join questions q on q.id = t.question_id join chapters c on c.id = q.chapter_id
       where t.test_id = (select id from class_tests order by created_at desc limit 1)
       group by 1`,
    ).all<{ s: string; n: number }>();
    expect(results.map((r) => r.n)).toEqual([2, 2, 2, 2]);
  });

  it('says so when the school has no questions for the exam', async () => {
    const made = await make({ exam: 'JEE Advanced' });
    expect(made.isError).toBe(true);
    expect(made.text).toContain('JEE Advanced');
  });
});
