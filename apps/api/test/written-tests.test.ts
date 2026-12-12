import { env } from 'cloudflare:workers';
import type { ClassTest, ClassTestSummary, PaperResponse } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, onPlan, seed } from './support';

/** Written class tests: the AI chat's descriptive paper saved as a class test. */

type One = { test: z.infer<typeof ClassTest> } & ErrorJson;
type List = { tests: z.infer<typeof ClassTestSummary>[] } & ErrorJson;
type Paper = z.infer<typeof PaperResponse> & ErrorJson;

const path = (schoolId: string) => `/api/schools/${schoolId}/written-tests`;
const body = {
  name: 'Science unit test',
  subject: 'Science',
  className: '10',
  duration: '45 min',
  questions: [
    {
      section: 'Section A: Short answer',
      text: 'Define photosynthesis.',
      marks: 2,
      answer: 'Plants make food from CO2 and water using light (1); oxygen is given out (1).',
    },
    { section: 'Section A: Short answer', text: 'Name two greenhouse gases.', marks: 2 },
    {
      section: 'Section B: Long answer',
      text: 'Explain how the heart pumps blood.',
      marks: 5,
      answer: 'Four chambers (1), valves (1), double circulation (3).',
    },
  ],
};

async function save(user = seed.users.aTeacher, school = seed.schoolA, extra = {}) {
  return callAs<One>(user, path(school), { method: 'POST', body: { ...body, ...extra } });
}

describe('written class tests', () => {
  it('a teacher saves a written paper: its questions, marks, sections and scheme', async () => {
    const res = await save();
    expect(res.status).toBe(201);
    const { test } = res.body;
    expect(test).toMatchObject({
      name: 'Science unit test',
      paperKind: 'written',
      subject: 'Science',
      questionCount: 3,
      questions: [],
      status: 'ready',
    });
    expect(test.written.map((q) => [q.section, q.marks])).toEqual([
      ['Section A: Short answer', 2],
      ['Section A: Short answer', 2],
      ['Section B: Long answer', 5],
    ]);
    expect(test.written[0]?.answer).toContain('oxygen');
    expect(test.written[1]?.answer).toBeNull();

    // It shows in the Class Tests list, and opens.
    const list = await callAs<List>(seed.users.aOwner, `/api/schools/${seed.schoolA}/tests`);
    const row = list.body.tests.find((t) => t.id === test.id);
    expect(row).toMatchObject({ paperKind: 'written', questionCount: 3 });
    const open = await callAs<One>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}`,
    );
    expect(open.body.test.written).toHaveLength(3);

    // Its paper prints as a written paper: one column, no cover or OMR, header from the paper.
    const paper = await callAs<Paper>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}/paper`,
    );
    expect(paper.status).toBe(200);
    expect(paper.body.test).toMatchObject({ paperKind: 'written', subject: 'Science' });
    expect(paper.body.test.written).toHaveLength(3);
    expect(paper.body.layout).toMatchObject({
      columns: 1,
      coverPage: false,
      omrSheet: false,
      answerKey: true,
      className: '10',
      duration: '45 min',
      maxMarks: '9',
    });
    expect(paper.body.layoutSaved).toBe(true);
  });

  it('existing tests stay multiple choice', async () => {
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `insert into class_tests (id, school_id, created_by, name) values (?, ?, ?, 'Old MCQ test')`,
    )
      .bind(id, seed.schoolA, seed.users.aTeacher)
      .run();
    const open = await callAs<One>(seed.users.aTeacher, `/api/schools/${seed.schoolA}/tests/${id}`);
    expect(open.body.test).toMatchObject({ paperKind: 'mcq', written: [], subject: null });
  });

  it('refuses online exams, paper sets and bank edits for a written paper', async () => {
    const { test } = (await save()).body;
    const base = `/api/schools/${seed.schoolA}`;
    await onPlan(seed.schoolA);
    const at = Math.floor(Date.now() / 1000);
    const exam = await callAs<ErrorJson>(seed.users.aTeacher, `${base}/online-exams`, {
      method: 'POST',
      body: {
        testId: test.id,
        name: 'Written online',
        opensAt: at,
        closesAt: at + 86_400,
        durationMinutes: 30,
        marksCorrect: 4,
        marksWrong: 1,
        shuffle: false,
        results: 'on_submit',
      },
    });
    expect(exam.status).toBe(409);
    expect(exam.body.error.code).toBe('written_test');
    const sets = await callAs<ErrorJson>(
      seed.users.aTeacher,
      `${base}/tests/${test.id}/paper/variants`,
      { method: 'POST', body: { sets: 2 } },
    );
    expect(sets.status).toBe(409);
    expect(sets.body.error.code).toBe('written_test');
    const reorder = await callAs<ErrorJson>(
      seed.users.aTeacher,
      `${base}/tests/${test.id}/questions`,
      { method: 'POST', body: { questionIds: [] } },
    );
    expect(reorder.status).toBe(409);
    expect(reorder.body.error.code).toBe('written_test');
  });

  it('a duplicate copies the written questions and header', async () => {
    const { test } = (await save()).body;
    const copy = await callAs<One>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}/duplicate`,
      { method: 'POST' },
    );
    expect(copy.status).toBe(201);
    expect(copy.body.test).toMatchObject({ paperKind: 'written', subject: 'Science' });
    expect(copy.body.test.written.map((q) => q.text)).toEqual(test.written.map((q) => q.text));
    expect(copy.body.test.written[0]?.id).not.toBe(test.written[0]?.id);
  });

  it('a student gets 403 and another school 404', async () => {
    expect((await save(seed.users.aStudent)).status).toBe(403);
    expect((await save(seed.users.bTeacher)).status).toBe(404);
    const { test } = (await save()).body;
    const viaB = await callAs(seed.users.bTeacher, `/api/schools/${seed.schoolB}/tests/${test.id}`);
    expect(viaB.status).toBe(404);
    const paperViaA = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}/paper`,
    );
    expect(paperViaA.status).toBe(404);
    const listB = await callAs<List>(seed.users.bTeacher, `/api/schools/${seed.schoolB}/tests`);
    expect(listB.body.tests.some((t) => t.id === test.id)).toBe(false);
  });

  it('checks the folder and classes belong to the school, and the questions', async () => {
    const folder = await save(seed.users.aTeacher, seed.schoolA, {
      folderId: crypto.randomUUID(),
    });
    expect(folder.status).toBe(404);
    expect(folder.body.error.code).toBe('folder_not_found');
    const classes = await save(seed.users.aTeacher, seed.schoolA, {
      classIds: [crypto.randomUUID()],
    });
    expect(classes.status).toBe(404);
    const none = await save(seed.users.aTeacher, seed.schoolA, { questions: [] });
    expect(none.status).toBe(400);
    const badMarks = await save(seed.users.aTeacher, seed.schoolA, {
      questions: [{ text: 'Q', marks: 1.3 }],
    });
    expect(badMarks.status).toBe(400);
  });
});
