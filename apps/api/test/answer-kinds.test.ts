import { env } from 'cloudflare:workers';
import type {
  ClassTestResponse,
  CreateExamResponse,
  ExamResultsResponse,
  ExamReviewResponse,
  ExamSessionResponse,
  PaperResultsResponse,
  PracticeSetResponse,
  QuestionTableResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { cleanAnswers, grade, markOne } from '../src/exams/grade';
import { optionOrders, toPublished, toShown } from '../src/exams/option-order';
import { callAs, type ErrorJson, onPlan, seed, sessionFor } from './support';

/** Questions answered with a number or several options, from the bank to the marks. */

type Test = z.infer<typeof ClassTestResponse> & ErrorJson;
type Created = z.infer<typeof CreateExamResponse> & ErrorJson;
type Session = z.infer<typeof ExamSessionResponse> & ErrorJson;
type Review = z.infer<typeof ExamReviewResponse>;
type Results = z.infer<typeof ExamResultsResponse>;
type Practice = z.infer<typeof PracticeSetResponse> & ErrorJson;
type Table = z.infer<typeof QuestionTableResponse>;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const [single, number, multi, table] = [id(), id(), id(), id()] as [string, string, string, string];
const school = seed.schoolA;
const base = `/api/schools/${school}`;
const { aTeacher: teacher, aStudent: student } = seed.users;
const operator = id();
const FIGURE = JSON.stringify({
  explanation_figure: { image: 'q/secret-diagram.svg', note: 'Secret note' },
  scoring: { full: 4, wrong: -1 },
});
const LISTS = { head: ['List I', 'List II'], rows: [['(P) mass', '(1) kg']], after: 'Match them.' };
let testId = '';

const now = () => Math.floor(Date.now() / 1000);
const post = <T>(who: string, path: string, body?: unknown) =>
  callAs<T>(who, path, { method: 'POST', ...(body !== undefined && { body }) });

beforeAll(async () => {
  await onPlan(school);
  await sessionFor(operator);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Kinds set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, subject_name, class_id, kb_id, name, created_at)
       values (?, 's', 'Physics', 'c', ?, 'Kinds', '2026')`,
    ).bind(chapter, kb),
    ...[single, number, multi, table].map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
           difficulty, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["w","x","y","z"]', 1, 'Because.', 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Kinds question ${i + 1}`),
    ),
    env.DB.prepare(
      `update questions set question_type = 'numeric', options = '[]', answer = ?, meta = ? where id = ?`,
    ).bind('{"ranges":[[12.4,12.6]]}', FIGURE, number),
    env.DB.prepare(
      `update questions set question_type = 'mcq_multi', answer = ?, meta = ? where id = ?`,
    ).bind('{"accepted":[[0,2]]}', FIGURE, multi),
    env.DB.prepare(`update questions set match_columns = ?, meta = ? where id = ?`).bind(
      JSON.stringify(LISTS),
      FIGURE,
      table,
    ),
  ]);
  const made = await post<Test>(teacher, `${base}/tests`, {
    name: 'Kinds test',
    chapters: [{ chapterId: chapter, count: 4 }],
  });
  testId = made.body.test.id;
});

const publish = (over: Record<string, unknown> = {}) =>
  post<Created>(teacher, `${base}/online-exams`, {
    testId,
    name: 'Kinds online',
    opensAt: now() - 60,
    closesAt: now() + 3600,
    durationMinutes: 30,
    marksCorrect: 4,
    marksWrong: 1,
    shuffle: true,
    shuffleOptions: true,
    results: 'on_submit',
    ...over,
  });

const SECRETS = [
  'correctIndex',
  'accepted',
  'Because.',
  'secret-diagram',
  'Secret note',
  'explanationFigure',
];

describe('marking', () => {
  const marking = { correct: 4, wrong: 1 };
  const several = { options: [[0, 1, 3]] };

  it('gives full, part, wrong and no marks for several right options', () => {
    expect(markOne(several, [3, 0, 1], marking)).toEqual({ state: 'correct', marks: 4 });
    expect(markOne(several, [0, 3], marking)).toEqual({ state: 'partial', marks: 2 });
    expect(markOne(several, [0, 2], marking)).toEqual({ state: 'wrong', marks: -1 });
    expect(markOne(several, undefined, marking)).toEqual({ state: 'skipped', marks: 0 });
    // Below 4 marks, only some of the right ones earn nothing and lose nothing.
    expect(markOne(several, [0, 3], { correct: 3, wrong: 1 })).toEqual({
      state: 'partial',
      marks: 0,
    });
  });

  it('accepts a number inside the range, however it is written', () => {
    const key = { numbers: [[-0.5, -0.4]] as [number, number][] };
    expect(markOne(key, '-.50', marking).state).toBe('correct');
    expect(markOne(key, '0.5', marking)).toEqual({ state: 'wrong', marks: -1 });
  });

  it('counts part marks apart, and leaves an old attempt as it was', () => {
    const key = { a: 1, b: several, c: { numbers: [[2, 2]] as [number, number][] } };
    expect(grade(key, { a: 1, b: [0], c: '3' }, marking)).toEqual({
      score: 4,
      maxScore: 12,
      correct: 1,
      wrong: 1,
      partial: 1,
      unattempted: 0,
    });
    expect(grade({ a: 1, b: 2 }, { a: 1, b: 0 }, marking)).toEqual({
      score: 3,
      maxScore: 8,
      correct: 1,
      wrong: 1,
      unattempted: 0,
    });
    // Attempts begun before the kinds were stored take option indexes only.
    expect(cleanAnswers({ a: 1, b: [0], c: '3', d: 9 }, { a: 4, b: 4, c: 4, d: 4 })).toEqual({
      a: 1,
    });
  });

  it('keeps only answers in the shape the question takes', () => {
    const counts = { n: 0, m: 4 };
    const kinds = { n: 'numeric', m: 'multi' } as const;
    expect(cleanAnswers({ n: '-', m: [] }, counts, kinds)).toEqual({});
    expect(cleanAnswers({ n: 2, m: 1 }, counts, kinds)).toEqual({});
    expect(cleanAnswers({ n: '2.5', m: [3, 0, 3, 7] }, counts, kinds)).toEqual({
      n: '2.5',
      m: [0, 3],
    });
  });

  it('puts several chosen options back in the published order', () => {
    const orders = { m: [2, 0, 3, 1] };
    const published = toPublished({ m: [0, 1], n: '7' }, orders);
    expect(published).toEqual({ m: [0, 2], n: '7' });
    expect(toShown(published, orders)).toEqual({ m: [0, 1], n: '7' });
  });
});

describe('an online exam with every kind', () => {
  it('takes, resumes, marks and reviews the answers without leaking the key', async () => {
    const created = await publish();
    expect(created.status).toBe(201);
    expect(created.body.skipped).toBe(0);
    const { exam } = created.body;
    const code = `/api/online-tests/${exam.code}`;
    const attempt = `/api/online-tests/attempts/${exam.id}`;

    const started = await post<Session>(student, `${code}/start`);
    const raw = JSON.stringify(started.body);
    for (const secret of SECRETS) expect(raw).not.toContain(secret);
    const shown = (q: string) => started.body.questions.find((x) => x.id === q);
    expect(shown(number)).toMatchObject({ kind: 'numeric', options: [] });
    expect(shown(table)?.matchTable).toEqual(LISTS);

    // The student picks by what the options say, in the order they see.
    const at = (q: string, text: string) => shown(q)?.options.indexOf(text) as number;
    const answers = {
      [single]: at(single, 'x'),
      [number]: '12.5',
      [multi]: [at(multi, 'y')],
      [table]: at(table, 'w'),
    };
    expect((await post(student, `${attempt}/answers`, { answers })).status).toBe(200);
    const resumed = await callAs<Session>(student, `${code}/session`);
    expect(resumed.body.answers).toEqual(answers);
    for (const secret of SECRETS) expect(JSON.stringify(resumed.body)).not.toContain(secret);

    const done = await post<{ result: unknown }>(student, `${attempt}/submit`);
    // 4 + 4 + 1 (one of two right options) - 1.
    const result = { score: 8, maxScore: 16, correct: 2, wrong: 1, partial: 1, unattempted: 0 };
    expect(done.body.result).toMatchObject(result);

    // The score is out, but the exam is still open for others: no answers yet.
    const early = await callAs<Review>(student, `${code}/review`);
    const text = JSON.stringify(early.body);
    for (const s of ['accepted', 'outcome', 'Because.', 'secret-diagram', 'Secret note']) {
      expect(text).not.toContain(s);
    }
    expect(early.body.questions.every((q) => q.correctIndex === null)).toBe(true);
    expect(early.body.result).toMatchObject(result);

    await env.DB.prepare('update online_exams set opens_at = ?, closes_at = ? where id = ?')
      .bind(now() - 7200, now() - 60, exam.id)
      .run();
    const review = await callAs<Review>(student, `${code}/review`);
    const of = (q: string) => review.body.questions.find((x) => x.id === q);
    expect(of(number)).toMatchObject({
      chosen: '12.5',
      acceptedNumbers: [[12.4, 12.6]],
      outcome: { state: 'correct', marks: 4 },
      explanationFigure: { note: 'Secret note' },
    });
    const m = of(multi);
    expect(m?.outcome).toEqual({ state: 'partial', marks: 1 });
    expect(m?.acceptedOptions?.[0]?.map((i) => m.options[i]).sort()).toEqual(['w', 'y']);
    expect((m?.chosen as number[] | undefined)?.map((i) => m?.options[i])).toEqual(['y']);

    const results = await callAs<Results>(teacher, `${base}/online-exams/${exam.id}`);
    expect(results.body.students[0]).toMatchObject({ score: 8, correct: 2, wrong: 1, partial: 1 });
    expect(results.body.questions.find((q) => q.questionId === number)).toMatchObject({
      answered: 1,
      correct: 1,
    });
  });
});

describe('everywhere else', () => {
  it('leaves both kinds out of student practice', async () => {
    const set = await post<Practice>(student, `${base}/practice`, {
      chapterIds: [chapter],
      count: 5,
      feedback: 'end',
    });
    expect(set.status).toBe(201);
    expect(set.body.questions.map((q) => q.id).sort()).toEqual([single, table].sort());
    expect(JSON.stringify(set.body)).not.toContain('secret-diagram');
  });

  it('does not mark answer sheets on them, and says which', async () => {
    const test = (await callAs<Test>(teacher, `${base}/tests/${testId}`)).body.test;
    const place = (q: string) => test.questions.findIndex((x) => x.id === q);
    const letters = ['-', '-', '-', '-'];
    letters[place(single)] = 'B';
    letters[place(table)] = 'B';
    letters[place(multi)] = 'A';
    const path = `${base}/tests/${testId}/results`;
    const saved = await post(teacher, path, {
      source: 'csv',
      rows: [{ rollNumber: '1', setCode: null, answers: letters.join('') }],
    });
    expect(saved.status).toBeLessThan(300);
    const page = await callAs<PaperResultsResponse>(teacher, path);
    expect(page.body.test.unmarked).toEqual(
      [place(number) + 1, place(multi) + 1].sort((a, b) => a - b),
    );
    expect(page.body.results[0]).toMatchObject({ score: 8, maxScore: 8, correct: 2, wrong: 0 });
  });

  it('never lets an edit replace their answer', async () => {
    const edit = (q: string, body: unknown) =>
      callAs<ErrorJson>(operator, `/api/admin/questions/${q}`, { method: 'PATCH', body });
    for (const body of [{ correctIndex: 1 }, { options: ['a', 'b'] }, { questionType: 'mcq' }]) {
      const refused = await edit(multi, body);
      expect([refused.status, refused.body.error.code]).toEqual([409, 'answer_not_editable']);
    }
    expect((await edit(multi, { explanation: 'New words.' })).status).toBe(200);
    const row = await env.DB.prepare('select answer from questions where id = ?')
      .bind(multi)
      .first<{ answer: string }>();
    expect(row?.answer).toBe('{"accepted":[[0,2]]}');
  });

  it('filters them by kind in the question table, with their answers', async () => {
    const list = await callAs<Table>(
      operator,
      `/api/admin/question-table?collectionId=${kb}&chapterId=${chapter}&kind=numeric`,
    );
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    expect(list.body.rows.map((r) => r.question.id)).toEqual([number]);
    expect(list.body.rows[0]?.question.acceptedNumbers).toEqual([[12.4, 12.6]]);
  });

  it('shuffles options per student without losing the marks', () => {
    const paper = [{ id: multi, options: ['w', 'x', 'y', 'z'], kind: 'multi' as const }];
    const orders = optionOrders('seed', paper as never);
    const seen = toShown({ [multi]: [0, 2] }, orders);
    expect(toPublished(seen, orders)).toEqual({ [multi]: [0, 2] });
  });
});
