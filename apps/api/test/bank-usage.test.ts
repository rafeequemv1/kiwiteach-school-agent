import { env } from 'cloudflare:workers';
import type {
  BankCount,
  ClassTestResponse,
  QuestionUsageResponse,
  QuestionUsesResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { approve, ask } from './ai-agent-actions-support';
import { callAs, type ErrorJson, seed } from './support';

type One = z.infer<typeof ClassTestResponse> & ErrorJson;
type Usage = z.infer<typeof QuestionUsageResponse>;
type Uses = z.infer<typeof QuestionUsesResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const classId = id();
const questions = Array.from({ length: 6 }, () => id());
const teacher = seed.users.aTeacher;
// Named as an exam, so whole papers can be asked from it.
const BANK = 'IISER';
const root = `/api/schools/${seed.schoolA}`;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 90000000 where school_id = ?',
    ).bind(seed.schoolB),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, ?, '2026', 1)`,
    ).bind(kb, BANK),
    env.DB.prepare(
      `insert into chapters (id, subject_id, subject_name, class_id, kb_id, kb_name, name, created_at) values (?, 's', 'Physics', 'c', ?, ?, 'Optics', '2026')`,
    ).bind(chapter, kb, BANK),
    env.DB.prepare(
      `insert into school_classes (id, school_id, name, join_code) values (?, ?, 'Class 12 A', 'USAGE23456')`,
    ).bind(classId, seed.schoolA),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Bank usage question ${i + 1}`),
    ),
  ]);
});

const usage = (userId: string, school = seed.schoolA) =>
  callAs<Usage & ErrorJson>(userId, `/api/schools/${school}/question-bank/used`);
const countOf = (u: Usage): BankCount | undefined => u.banks.find((b) => b.name === BANK);

describe('what a school used from its bank', () => {
  let test = '';
  let used: string[] = [];

  it('counts the bank and the questions used, and names the test, exam and class', async () => {
    const made = await callAs<One>(teacher, `${root}/tests`, {
      method: 'POST',
      body: { name: 'Optics test', chapters: [{ chapterId: chapter, count: 4 }] },
    });
    expect(made.status).toBe(201);
    test = made.body.test.id;
    used = made.body.test.questions.map((q) => q.id);
    await env.DB.prepare(
      'insert into class_test_classes (test_id, class_id, school_id) values (?, ?, ?)',
    )
      .bind(test, classId, seed.schoolA)
      .run();

    const res = await usage(teacher);
    expect(res.status).toBe(200);
    expect(countOf(res.body)).toEqual({ name: BANK, total: 6, used: 4, mine: 4 });
    expect(res.body.recent.find((r) => r.id === test)).toMatchObject({
      kind: 'class_test',
      name: 'Optics test',
      exams: [BANK],
      classes: ['Class 12 A'],
      questions: 4,
      mine: true,
    });
    const one = await callAs<Uses>(teacher, `${root}/question-bank/questions/${used[0]}/uses`);
    expect(one.body.uses.map((u) => u.name)).toEqual(['Optics test']);
  });

  it('keeps each school to its own uses, and tells "you" from the school', async () => {
    const other = await usage(seed.users.bTeacher, seed.schoolB);
    expect(countOf(other.body)).toMatchObject({ total: 6, used: 0, mine: 0 });
    expect(other.body.recent.some((r) => r.id === test)).toBe(false);
    const theirs = await callAs<Uses>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/question-bank/questions/${used[0]}/uses`,
    );
    expect(theirs.body.uses).toEqual([]);
    expect((await usage(seed.users.bTeacher)).status).toBe(404);
    const owner = await usage(seed.users.aOwner);
    expect(countOf(owner.body)).toMatchObject({ used: 4, mine: 0 });
  });

  it('gives a question back when it is swapped out of the test', async () => {
    const out = used[0] ?? '';
    const res = await callAs<One>(teacher, `${root}/tests/${test}/questions/${out}/replace`, {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    expect(countOf((await usage(teacher)).body)).toMatchObject({ used: 4 });
    const uses = await callAs<Uses>(teacher, `${root}/question-bank/questions/${out}/uses`);
    expect(uses.body.uses).toEqual([]);
  });

  it('still lists a test after it is deleted, without its name', async () => {
    const made = await callAs<One>(teacher, `${root}/tests`, {
      method: 'POST',
      body: { name: 'Gone soon', chapters: [{ chapterId: chapter, count: 1 }] },
    });
    const gone = made.body.test.id;
    await callAs(teacher, `${root}/tests/${gone}`, { method: 'DELETE' });
    const row = (await usage(teacher)).body.recent.find((r) => r.id === gone);
    expect(row).toMatchObject({ name: null, questions: 1 });
  });
});

describe('the chat’s "Fresh questions only" switch', () => {
  const teacherB = seed.users.bTeacher;
  const paper = (count: number, freshOnly: boolean, more = {}) =>
    ask(
      [['create_class_test', { chapters: [{ chapterId: chapter, count }], ...more }]],
      teacherB,
      seed.schoolB,
      { freshOnly },
    );
  const make = async (r: Awaited<ReturnType<typeof ask>>) =>
    (await approve(r.chatId, r.card.token, teacherB, seed.schoolB)).body;
  let lastTest = '';

  it('picks only unused questions, and says how many are missing', async () => {
    const first = await make(await paper(4, true));
    expect(first.result).toMatchObject({ kind: 'class_test', questionCount: 4, fresh: true });
    expect(first.result).not.toHaveProperty('short');
    const second = await make(await paper(5, true));
    expect(second.result).toMatchObject({ questionCount: 2, short: 3, fresh: true });
    const { results } = await env.DB.prepare(
      `select question_id from question_usage where school_id = ? and kind = 'class_test'`,
    )
      .bind(seed.schoolB)
      .all();
    expect(results).toHaveLength(6);
    lastTest = second.result.kind === 'class_test' ? second.result.testId : '';
  });

  it('makes nothing when every question was used, by chapter or for a whole exam', async () => {
    const chapterCard = await paper(1, true);
    expect((await make(chapterCard)).error.code).toBe('no_fresh_questions');
    const whole = await ask(
      [['create_class_test', { exam: 'IISER', questions: 3, subjects: ['Physics'] }]],
      teacherB,
      seed.schoolB,
      { freshOnly: true },
    );
    expect(whole.card).toBeUndefined();
    expect(whole.steps[0]).toMatchObject({ ok: false, error: 'no_fresh_questions' });
  });

  it('will not swap a question for a used one while it is on', async () => {
    const edit = (freshOnly: boolean) =>
      ask([['edit_class_test', { testId: lastTest, replace: [1] }]], teacherB, seed.schoolB, {
        freshOnly,
      });
    expect((await make(await edit(true))).error.code).toBe('no_replacement');
    expect((await make(await edit(false))).result).toMatchObject({ kind: 'change', count: 2 });
  });

  it('uses questions again when it is off, whatever the model asks for', async () => {
    const off = await make(await paper(5, false, { fresh: true }));
    expect(off.result).toMatchObject({ questionCount: 5 });
    expect(off.result).not.toHaveProperty('fresh');
  });
});
