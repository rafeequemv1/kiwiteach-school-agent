import { env } from 'cloudflare:workers';
import type { BankQuestionsResponse, ClassTestResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type One = z.infer<typeof ClassTestResponse> & ErrorJson;
type Bank = z.infer<typeof BankQuestionsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
// A catalog collection: both schools may use the same questions.
const questions = Array.from({ length: 6 }, () => id());
const teacherA = seed.users.aTeacher;
const teacherB = seed.users.bTeacher;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Usage question ${i + 1}`),
    ),
  ]);
});

const create = (school: string, userId: string, body: unknown) =>
  callAs<One>(userId, `/api/schools/${school}/tests`, { method: 'POST', body });
const bankOf = (school: string, userId: string) =>
  callAs<Bank>(
    userId,
    `/api/schools/${school}/question-bank/questions?chapterId=${chapter}&limit=50`,
  );
const usageRows = (school: string) =>
  env.DB.prepare('select question_id, kind, source_id from question_usage where school_id = ?')
    .bind(school)
    .all<{ question_id: string; kind: string; source_id: string }>();

describe('question usage', () => {
  let firstTest = '';
  let picked: string[] = [];

  it('records the questions a new class test uses, for that school only', async () => {
    const res = await create(seed.schoolA, teacherA, {
      name: 'Usage one',
      chapters: [{ chapterId: chapter, count: 3 }],
    });
    expect(res.status).toBe(201);
    firstTest = res.body.test.id;
    picked = res.body.test.questions.map((q) => q.id);
    const rows = (await usageRows(seed.schoolA)).results;
    expect(rows.map((r) => r.question_id).sort()).toEqual([...picked].sort());
    expect(rows.every((r) => r.kind === 'class_test' && r.source_id === firstTest)).toBe(true);
    expect((await usageRows(seed.schoolB)).results).toEqual([]);
  });

  it('shows "used N times" in the school\'s own bank and never another school\'s', async () => {
    const mine = await bankOf(seed.schoolA, teacherA);
    expect(mine.status).toBe(200);
    for (const q of picked) expect(mine.body.usedCounts[q]).toBe(1);
    expect(mine.body.used.sort()).toEqual([...picked].sort());

    const theirs = await bankOf(seed.schoolB, teacherB);
    expect(theirs.status).toBe(200);
    expect(theirs.body.questions.length).toBe(questions.length);
    expect(theirs.body.usedCounts).toEqual({});
    expect(theirs.body.used).toEqual([]);

    // Someone from another school asking for this school's bank gets nothing.
    expect((await bankOf(seed.schoolA, teacherB)).status).toBe(404);
  });

  it('prefers unused questions, and skips recently used ones when asked', async () => {
    const res = await create(seed.schoolA, teacherA, {
      name: 'Usage two',
      chapters: [{ chapterId: chapter, count: 3 }],
    });
    const second = res.body.test.questions.map((q) => q.id);
    expect(second.filter((q) => picked.includes(q))).toEqual([]);

    // Every question is used now: avoiding the last 30 days leaves none.
    const avoid = await create(seed.schoolA, teacherA, {
      name: 'Usage three',
      chapters: [{ chapterId: chapter, count: 2 }],
      avoidUsedDays: 30,
    });
    expect(avoid.status).toBe(409);
    expect(avoid.body.error.code).toBe('no_questions');

    // Another school's usage does not count against this one.
    const other = await create(seed.schoolB, teacherB, {
      name: 'Fresh for B',
      chapters: [{ chapterId: chapter, count: 2 }],
      avoidUsedDays: 30,
    });
    expect(other.status).toBe(201);
    expect(other.body.test.questions).toHaveLength(2);
  });

  it('counts each use: a copied test and an online exam add to the count', async () => {
    const copy = await callAs<One>(
      teacherA,
      `/api/schools/${seed.schoolA}/tests/${firstTest}/duplicate`,
      { method: 'POST' },
    );
    expect(copy.status).toBe(201);
    const now = Math.floor(Date.now() / 1000);
    const exam = await callAs(teacherA, `/api/schools/${seed.schoolA}/online-exams`, {
      method: 'POST',
      body: {
        testId: firstTest,
        name: 'Usage exam',
        opensAt: now,
        closesAt: now + 3600,
        durationMinutes: 30,
        marksCorrect: 4,
        marksWrong: 1,
        shuffle: false,
        results: 'on_submit',
      },
    });
    expect(exam.status).toBe(201);
    const mine = await bankOf(seed.schoolA, teacherA);
    for (const q of picked) expect(mine.body.usedCounts[q]).toBe(3);
    const kinds = new Set((await usageRows(seed.schoolA)).results.map((r) => r.kind));
    expect(kinds).toEqual(new Set(['class_test', 'online_exam']));
    // School B used two questions once each; school A's uses never show there.
    const theirs = Object.values((await bankOf(seed.schoolB, teacherB)).body.usedCounts);
    expect(theirs).toEqual([1, 1]);
  });
});
