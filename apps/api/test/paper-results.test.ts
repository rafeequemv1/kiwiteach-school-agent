import { env } from 'cloudflare:workers';
import {
  answerKey,
  type ClassReportResponse,
  type ClassTestResponse,
  type PaperResponse,
  type PaperResultsResponse,
  type SaveResultsResponse,
  type StudentReportResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, onPlan, seed } from './support';

// Seats and features beyond the default plan (billing/limits.ts).
beforeAll(async () => {
  await onPlan(seed.schoolA);
  await onPlan(seed.schoolB);
});

type Test = z.infer<typeof ClassTestResponse> & ErrorJson;
type Results = PaperResultsResponse & ErrorJson;
type Saved = SaveResultsResponse & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 4 }, () => id());
const school = seed.schoolA;
const base = `/api/schools/${school}`;
const { aTeacher: teacher, aStudent: student, bTeacher, bOwner } = seed.users;
let testId = '';
let classId = '';
const students: Record<string, string> = {};
const results = () => `${base}/tests/${testId}/results`;
/** Each set's correct answers as letters, in its printed order. */
let keyA = '';
let keyB = '';
const wrongFor = (letter: string) => (letter === 'A' ? 'B' : 'A');

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'OMR set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Physics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["w","x","y","z"]', ?, 'Easy', '2026', 'test', '{}', 'none',
           0.5, 'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `OMR question ${i + 1}`, i % 4),
    ),
  ]);
  const made = await callAs<Test>(teacher, `${base}/tests`, {
    method: 'POST',
    body: { name: 'OMR test', chapters: [{ chapterId: chapter, count: 4 }] },
  });
  testId = made.body.test.id;
  await callAs(teacher, `${base}/tests/${testId}/paper/variants`, {
    method: 'POST',
    body: { sets: 2, shuffleOptions: true },
  });
  const paper = await callAs<z.infer<typeof PaperResponse> & ErrorJson>(
    teacher,
    `${base}/tests/${testId}/paper`,
  );
  const letters = (code: string) =>
    answerKey(
      paper.body.test.questions,
      paper.body.variants.find((v) => v.setCode === code),
      paper.body.layout.sections,
    )
      .map((k) => String.fromCharCode(65 + (k.correctIndex ?? 0)))
      .join('');
  keyA = letters('A');
  keyB = letters('B');
  const klass = await callAs<{ class: { id: string } }>(teacher, `${base}/classes`, {
    method: 'POST',
    body: { name: 'OMR class' },
  });
  classId = klass.body.class.id;
  for (const [name, roll] of [
    ['Asha', '101'],
    ['Bilal', '102'],
    ['Chitra', '103'],
    ['Dev', '104'],
  ] as const) {
    const s = await callAs<{ student: { id: string } }>(teacher, `${base}/students`, {
      method: 'POST',
      body: { name, rollNumber: roll, classId },
    });
    students[name] = s.body.student.id;
  }
});

describe('paper test results', () => {
  it('starts empty with the default marking and the test sets', async () => {
    const res = await callAs<Results>(teacher, results());
    expect(res.status).toBe(200);
    expect(res.body.marking).toEqual({ correct: 4, wrong: -1, blank: 0 });
    expect(res.body.test).toMatchObject({ questionCount: 4, sets: ['A', 'B'] });
    expect(res.body.results).toEqual([]);
    expect(res.body.classId).toBeNull();
  });

  it('grades uploaded rows with their set key and matches roll numbers', async () => {
    const settings = await callAs<Results>(teacher, `${results()}/settings`, {
      method: 'PATCH',
      body: { classId, marking: { correct: 4, wrong: -1, blank: 0 } },
    });
    expect(settings.status).toBe(200);
    const saved = await callAs<Saved>(teacher, results(), {
      method: 'POST',
      body: {
        source: 'csv',
        rows: [
          { rollNumber: '101', setCode: 'A', answers: keyA },
          { rollNumber: '102', setCode: 'B', answers: keyB },
          // Set A by default: right, double mark, blank, wrong.
          { rollNumber: '0103', setCode: null, answers: `${keyA[0]}*-${wrongFor(keyA[3] ?? '')}` },
          { rollNumber: '999', setCode: 'A', answers: keyA },
          { rollNumber: '104', setCode: 'C', answers: 'A' },
          { rollNumber: '104', setCode: 'A', answers: 'ABCDA' },
        ],
      },
    });
    expect(saved.status).toBe(201);
    expect(saved.body).toEqual({
      saved: 4,
      matched: 3,
      unmatched: 1,
      errors: [
        { row: 5, code: 'set_unknown' },
        { row: 6, code: 'answers_too_long' },
      ],
    });
    const res = await callAs<Results>(teacher, results());
    const byRoll = new Map(res.body.results.map((r) => [r.rollNumber, r]));
    expect(byRoll.get('101')).toMatchObject({ score: 16, correct: 4, studentName: 'Asha' });
    expect(byRoll.get('102')).toMatchObject({ score: 16, correct: 4, setCode: 'B' });
    // A right, a double mark, a blank, a wrong answer: 4 - 1 + 0 - 1.
    expect(byRoll.get('0103')).toMatchObject({
      score: 2,
      multi: 1,
      blank: 1,
      wrong: 1,
      studentId: students.Chitra,
    });
    expect(byRoll.get('999')?.studentId).toBeNull();
    const first = res.body.stats.find((s) => s.number === 1);
    expect(first).toMatchObject({ correct: 4, wrong: 0 });
    expect(first?.picks[first.correctIndex ?? 0]).toBe(4);
    expect(res.body.stats.find((s) => s.number === 2)).toMatchObject({ correct: 3, multi: 1 });
  });

  it('a new sheet replaces the student earlier one; marking changes regrade', async () => {
    await callAs<Saved>(teacher, results(), {
      method: 'POST',
      body: {
        source: 'scan',
        rows: [{ rollNumber: '101', setCode: 'A', answers: keyA.slice(0, 3) }],
      },
    });
    const regraded = await callAs<Results>(teacher, `${results()}/settings`, {
      method: 'PATCH',
      body: { classId, marking: { correct: 3, wrong: -1, blank: -0.5 } },
    });
    const asha = regraded.body.results.filter((r) => r.studentId === students.Asha);
    expect(asha).toHaveLength(1);
    expect(asha[0]).toMatchObject({ score: 9 - 0.5, source: 'scan', maxScore: 12 });
  });

  it('matches an unmatched sheet by hand, once per student', async () => {
    const res = await callAs<Results>(teacher, results());
    const loose = res.body.results.find((r) => r.studentId === null);
    const url = `${results()}/${loose?.id}`;
    const taken = await callAs<ErrorJson>(teacher, url, {
      method: 'PATCH',
      body: { studentId: students.Asha },
    });
    expect(taken.status).toBe(409);
    const matched = await callAs<{ result: { studentName: string; score: number } } & ErrorJson>(
      teacher,
      url,
      { method: 'PATCH', body: { studentId: students.Dev, answers: keyA.slice(0, 1) } },
    );
    expect(matched.status).toBe(200);
    expect(matched.body.result).toMatchObject({ studentName: 'Dev', score: 3 - 1.5 });
    const badSet = await callAs<ErrorJson>(teacher, url, {
      method: 'PATCH',
      body: { setCode: 'D' },
    });
    expect(badSet.body.error?.code).toBe('set_unknown');
  });

  it('shows paper results in the class and student reports', async () => {
    const klass = await callAs<ClassReportResponse & ErrorJson>(
      teacher,
      `${base}/reports/classes/${classId}`,
    );
    const exam = klass.body.exams.find((e) => e.id === testId);
    expect(exam).toMatchObject({ kind: 'paper', name: 'OMR test', maxScore: 12 });
    const bilal = klass.body.students.find((s) => s.id === students.Bilal);
    expect(bilal?.scores[testId]).toBe(12);
    const report = await callAs<StudentReportResponse & ErrorJson>(
      teacher,
      `${base}/reports/students/${students.Chitra}`,
    );
    expect(report.body.attempts).toHaveLength(1);
    expect(report.body.attempts[0]).toMatchObject({
      kind: 'paper',
      correct: 1,
      wrong: 2,
      unattempted: 1,
    });
    expect(report.body.attempts[0]?.subjects.Physics).toEqual({
      correct: 1,
      wrong: 2,
      unattempted: 1,
    });
  });

  it('refuses other schools (404) and students (403)', async () => {
    const res = await callAs<Results>(teacher, results());
    const one = `${results()}/${res.body.results[0]?.id}`;
    const body = { source: 'csv', rows: [{ rollNumber: '1', setCode: 'A', answers: 'A' }] };
    const settings = { classId: null, marking: { correct: 4, wrong: -1, blank: 0 } };
    for (const who of [bTeacher, bOwner]) {
      expect((await callAs(who, results())).status).toBe(404);
      expect((await callAs(who, results(), { method: 'POST', body })).status).toBe(404);
      expect(
        (await callAs(who, `${results()}/settings`, { method: 'PATCH', body: settings })).status,
      ).toBe(404);
      expect((await callAs(who, one, { method: 'PATCH', body: { answers: 'A' } })).status).toBe(
        404,
      );
      expect((await callAs(who, one, { method: 'DELETE' })).status).toBe(404);
    }
    expect((await callAs(student, results())).status).toBe(403);
    expect((await callAs(student, results(), { method: 'POST', body })).status).toBe(403);
    expect((await callAs(student, one, { method: 'DELETE' })).status).toBe(403);
    // Another school's student cannot be matched in.
    const other = await env.DB.prepare(
      `insert into school_students (id, school_id, name, roll_number) values (?, ?, 'Elsewhere', '5') returning id`,
    )
      .bind(id(), seed.schoolB)
      .first<{ id: string }>();
    const foreign = await callAs(teacher, one, {
      method: 'PATCH',
      body: { studentId: other?.id },
    });
    expect(foreign.status).toBe(404);
    const bad = await callAs(teacher, results(), {
      method: 'POST',
      body: { source: 'csv', rows: [{ rollNumber: '1', setCode: 'A', answers: 'AE' }] },
    });
    expect(bad.status).toBe(400);
  });

  it('deletes a sheet', async () => {
    const res = await callAs<Results>(teacher, results());
    const one = `${results()}/${res.body.results[0]?.id}`;
    expect((await callAs(teacher, one, { method: 'DELETE' })).status).toBe(200);
    expect((await callAs(teacher, one, { method: 'DELETE' })).status).toBe(404);
  });
});
