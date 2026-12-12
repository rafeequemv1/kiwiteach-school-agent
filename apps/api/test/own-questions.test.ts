import { env } from 'cloudflare:workers';
import type { ClassTest as ClassTestSchema, OwnQuestion } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

/** The school's own questions page: list, write, edit, delete, add to a class test. */

type One = { question: OwnQuestion; tests: { id: string; name: string }[] } & ErrorJson;
type List = { questions: OwnQuestion[]; total: number; subjects: string[] } & ErrorJson;

const testA = crypto.randomUUID();
const testB = crypto.randomUUID();
const base = (schoolId: string) => `/api/schools/${schoolId}/own-questions`;
const body = {
  questionText: 'Which gas do plants take in for photosynthesis?',
  options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'],
  correctIndex: 1,
  difficulty: 'Easy',
  subjectName: 'Biology',
  chapterName: 'Photosynthesis',
  topicTag: 'Gas exchange',
};

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into class_tests (id, school_id, created_by, name, status) values (?, ?, ?, 'Own unit test', 'ready')`,
    ).bind(testA, seed.schoolA, seed.users.aTeacher),
    env.DB.prepare(
      `insert into class_tests (id, school_id, created_by, name, status) values (?, ?, ?, 'Beta test', 'ready')`,
    ).bind(testB, seed.schoolB, seed.users.bTeacher),
  ]);
});

async function create(extra: Partial<typeof body> = {}) {
  const res = await callAs<One>(seed.users.aTeacher, base(seed.schoolA), {
    method: 'POST',
    body: { ...body, ...extra },
  });
  expect(res.status).toBe(201);
  return res.body.question;
}

describe('own questions', () => {
  it('a teacher writes, lists, searches and filters them', async () => {
    const q = await create();
    expect(q).toMatchObject({ source: 'manual', correctIndex: 1, usedIn: 0 });
    await create({
      questionText: 'What is the unit of force?',
      subjectName: 'Physics',
      difficulty: 'Medium',
    } as never);
    const all = await callAs<List>(seed.users.aOwner, base(seed.schoolA));
    expect(all.status).toBe(200);
    expect(all.body.total).toBeGreaterThanOrEqual(2);
    expect(all.body.subjects).toEqual(expect.arrayContaining(['Biology', 'Physics']));
    const search = await callAs<List>(seed.users.aTeacher, `${base(seed.schoolA)}?q=unit+of+force`);
    expect(search.body.questions.map((x) => x.questionText)).toEqual([
      'What is the unit of force?',
    ]);
    const bySubject = await callAs<List>(
      seed.users.aTeacher,
      `${base(seed.schoolA)}?subject=Biology&difficulty=Easy`,
    );
    expect(bySubject.body.questions.every((x) => x.subjectName === 'Biology')).toBe(true);
  });

  it('refuses an answer that is not one of the options', async () => {
    const res = await callAs<ErrorJson>(seed.users.aTeacher, base(seed.schoolA), {
      method: 'POST',
      body: { ...body, correctIndex: 5 },
    });
    expect(res.status).toBe(400);
  });

  it('another school gets 404 and a student 403', async () => {
    const q = await create();
    const path = `${base(seed.schoolA)}/${q.id}`;
    // A member of school B asking through school A is not a member there.
    expect((await callAs(seed.users.bTeacher, base(seed.schoolA))).status).toBe(404);
    expect((await callAs(seed.users.bTeacher, path)).status).toBe(404);
    // Through their own school the question does not exist.
    const viaB = `${base(seed.schoolB)}/${q.id}`;
    expect((await callAs(seed.users.bTeacher, viaB)).status).toBe(404);
    const edit = await callAs(seed.users.bTeacher, viaB, { method: 'PATCH', body });
    expect(edit.status).toBe(404);
    expect((await callAs(seed.users.bTeacher, viaB, { method: 'DELETE' })).status).toBe(404);
    const list = await callAs<List>(seed.users.bTeacher, base(seed.schoolB));
    expect(list.body.questions.some((x) => x.id === q.id)).toBe(false);
    // Students may not read or write the school's questions.
    expect((await callAs(seed.users.aStudent, base(seed.schoolA))).status).toBe(403);
    const write = await callAs(seed.users.aStudent, base(seed.schoolA), { method: 'POST', body });
    expect(write.status).toBe(403);
    // Adding school A's question to school B's test is refused.
    const add = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/tests/${testB}/own-questions`,
      {
        method: 'POST',
        body: { questionIds: [q.id] },
      },
    );
    expect(add.status).toBe(404);
  });

  it('edits a question', async () => {
    const q = await create();
    const res = await callAs<One>(seed.users.aTeacher, `${base(seed.schoolA)}/${q.id}`, {
      method: 'PATCH',
      body: { ...body, questionText: 'Edited text', explanation: 'Because.' },
    });
    expect(res.status).toBe(200);
    expect(res.body.question).toMatchObject({
      questionText: 'Edited text',
      explanation: 'Because.',
    });
  });

  it('adds questions to a class test, once each, after its others', async () => {
    const q1 = await create();
    const q2 = await create();
    const path = `/api/schools/${seed.schoolA}/tests/${testA}/own-questions`;
    const first = await callAs<{ added: number; questionCount: number }>(
      seed.users.aTeacher,
      path,
      {
        method: 'POST',
        body: { questionIds: [q1.id, q2.id] },
      },
    );
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ added: 2, questionCount: 2 });
    const again = await callAs<{ added: number }>(seed.users.aTeacher, path, {
      method: 'POST',
      body: { questionIds: [q1.id] },
    });
    expect(again.body.added).toBe(0);
    const test = await callAs<{ test: z.infer<typeof ClassTestSchema> }>(
      seed.users.aTeacher,
      `/api/schools/${seed.schoolA}/tests/${testA}`,
    );
    expect(test.body.test.questions.map((x) => x.id)).toEqual([q1.id, q2.id]);
  });

  it('refuses to delete a question a test uses unless forced', async () => {
    const q = await create();
    await callAs(seed.users.aTeacher, `/api/schools/${seed.schoolA}/tests/${testA}/own-questions`, {
      method: 'POST',
      body: { questionIds: [q.id] },
    });
    const one = await callAs<One>(seed.users.aTeacher, `${base(seed.schoolA)}/${q.id}`);
    expect(one.body.tests.map((t) => t.id)).toEqual([testA]);
    const refused = await callAs<ErrorJson>(seed.users.aTeacher, `${base(seed.schoolA)}/${q.id}`, {
      method: 'DELETE',
    });
    expect(refused.status).toBe(409);
    expect(refused.body.error.code).toBe('own_question_in_use');
    const forced = await callAs(seed.users.aTeacher, `${base(seed.schoolA)}/${q.id}?force=true`, {
      method: 'DELETE',
    });
    expect(forced.status).toBe(200);
    expect((await callAs(seed.users.aTeacher, `${base(seed.schoolA)}/${q.id}`)).status).toBe(404);
    const left = await env.DB.prepare(
      'select count(*) as n from class_test_own_questions where question_id = ?',
    )
      .bind(q.id)
      .first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});
