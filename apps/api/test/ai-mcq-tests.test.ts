import type { ClassTest, PaperResponse } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

/** An MCQ paper the AI chat wrote, saved as a class test of the school's own questions. */

type One = { test: z.infer<typeof ClassTest> } & ErrorJson;
type Paper = z.infer<typeof PaperResponse> & ErrorJson;
type Own = { questions: { id: string; source: string; questionText: string }[] } & ErrorJson;

const path = (schoolId: string) => `/api/schools/${schoolId}/ai-mcq-tests`;
const body = {
  name: 'Light – Reflection and Refraction',
  subject: 'Science',
  className: '10',
  duration: '30 min',
  maxMarks: '3',
  instructions: 'All questions are compulsory.\nEach question carries 1 mark.',
  questions: [
    {
      text: 'Which mirror is used as a rear-view mirror?',
      options: ['Plane mirror', 'Convex mirror', 'Concave mirror', 'None'],
      correctIndex: 1,
      explanation: 'It gives a wider field of view.',
    },
    {
      text: 'The focal length of a mirror of radius $R$ is',
      options: ['$R$', '$2R$', '$f = \\frac{R}{2}$', '$\\frac{R}{4}$'],
      correctIndex: 2,
    },
    {
      text: 'The SI unit of power of a lens is',
      options: ['Watt', 'Dioptre', 'Metre', 'Joule'],
      correctIndex: null,
    },
  ],
};

async function save(user = seed.users.aTeacher, school = seed.schoolA, extra = {}) {
  return callAs<One>(user, path(school), { method: 'POST', body: { ...body, ...extra } });
}

describe('AI MCQ papers saved as class tests', () => {
  it('a teacher saves the paper: options, answers and the header', async () => {
    const res = await save();
    expect(res.status).toBe(201);
    const { test } = res.body;
    expect(test).toMatchObject({
      name: body.name,
      paperKind: 'mcq',
      subject: 'Science',
      questionCount: 3,
      status: 'ready',
    });
    expect(test.questions.map((q) => q.correctIndex)).toEqual([1, 2, null]);
    expect(test.questions[1]?.options[2]).toBe('$f = \\frac{R}{2}$');
    expect(test.questions[0]?.explanation).toContain('wider');

    const paper = await callAs<Paper>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}/paper`,
    );
    expect(paper.status).toBe(200);
    expect(paper.body.layout).toMatchObject({
      columns: 2,
      className: '10',
      duration: '30 min',
      maxMarks: '3',
      coverPage: false,
    });
    expect(paper.body.layout.instructions).toContain('compulsory');

    // The questions are the school's own, written by AI.
    const own = await callAs<Own>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/own-questions?q=rear-view`,
    );
    expect(own.body.questions[0]).toMatchObject({ source: 'ai_chapter' });
  });

  it('one column when asked', async () => {
    const { test } = (await save(seed.users.aTeacher, seed.schoolA, { columns: 1 })).body;
    const paper = await callAs<Paper>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${test.id}/paper`,
    );
    expect(paper.body.layout.columns).toBe(1);
  });

  it('a student gets 403 and another school 404; the test stays in its school', async () => {
    expect((await save(seed.users.aStudent)).status).toBe(403);
    expect((await save(seed.users.bTeacher)).status).toBe(404);
    const { test } = (await save()).body;
    const viaB = await callAs(seed.users.bTeacher, `/api/schools/${seed.schoolB}/tests/${test.id}`);
    expect(viaB.status).toBe(404);
    const viaA = await callAs(seed.users.bTeacher, `/api/schools/${seed.schoolA}/tests/${test.id}`);
    expect(viaA.status).toBe(404);
    const ownB = await callAs<Own>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/own-questions?q=rear-view`,
    );
    expect(ownB.body.questions).toHaveLength(0);
  });

  it('checks the questions, answers, folder and classes', async () => {
    const none = await save(seed.users.aTeacher, seed.schoolA, { questions: [] });
    expect(none.status).toBe(400);
    const oneOption = await save(seed.users.aTeacher, seed.schoolA, {
      questions: [{ text: 'Q', options: ['only'], correctIndex: null }],
    });
    expect(oneOption.status).toBe(400);
    const badAnswer = await save(seed.users.aTeacher, seed.schoolA, {
      questions: [{ text: 'Q', options: ['a', 'b'], correctIndex: 3 }],
    });
    expect(badAnswer.status).toBe(400);
    const folder = await save(seed.users.aTeacher, seed.schoolA, {
      folderId: crypto.randomUUID(),
    });
    expect(folder.status).toBe(404);
    const classes = await save(seed.users.aTeacher, seed.schoolA, {
      classIds: [crypto.randomUUID()],
    });
    expect(classes.status).toBe(404);
  });
});
