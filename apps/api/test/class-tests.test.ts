import { env } from 'cloudflare:workers';
import type {
  ClassTestResponse,
  ClassTestsResponse,
  QuestionReportsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type One = z.infer<typeof ClassTestResponse> & ErrorJson;
type List = z.infer<typeof ClassTestsResponse> & ErrorJson;
type Reports = z.infer<typeof QuestionReportsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const other = id();
// Six questions: four Easy, two Hard.
const questions = Array.from({ length: 6 }, () => id());
const operator = seed.users.outsider;
const teacher = seed.users.aTeacher;
const school = seed.schoolA;

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', '2026'), (?, 's', 'c', ?, 'Waves', '2026')`,
    ).bind(chapter, kb, other, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, ?, '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
           '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`, i < 4 ? 'Easy' : 'Hard'),
    ),
    env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`).bind(
      operator,
    ),
  ]);
});

const tests = `/api/schools/${school}/tests`;
const create = (body: unknown, userId = teacher) =>
  callAs<One>(userId, tests, { method: 'POST', body });

describe('question reports', () => {
  const reports = `/api/schools/${school}/question-bank/reports`;

  it('lets a teacher report and unreport a question; operators see and dismiss reports', async () => {
    const q = questions[0];
    const reported = await callAs(teacher, reports, {
      method: 'POST',
      body: { questionId: q, reason: 'out_of_syllabus' },
    });
    expect(reported.status).toBe(200);
    // Twice is fine.
    await callAs(teacher, reports, {
      method: 'POST',
      body: { questionId: q, reason: 'out_of_syllabus' },
    });
    const bank = await callAs<{ reports: Record<string, string[]> }>(
      teacher,
      `/api/schools/${school}/question-bank/questions?chapterId=${chapter}`,
    );
    expect(bank.body.reports).toEqual({ [q as string]: ['out_of_syllabus'] });

    expect((await callAs(teacher, '/api/admin/question-reports')).status).toBe(403);
    const inbox = await callAs<Reports>(operator, '/api/admin/question-reports');
    expect(inbox.body.reports.map((r) => [r.question.id, r.reasons, r.schools])).toEqual([
      [q, ['out_of_syllabus'], ['Alpha School']],
    ]);
    await callAs(teacher, reports, {
      method: 'POST',
      body: { questionId: questions[1], reason: 'incorrect_figure' },
    });
    await callAs(teacher, `${reports}/${questions[1]}/incorrect_figure`, { method: 'DELETE' });
    expect(
      (await callAs<Reports>(operator, '/api/admin/question-reports')).body.reports,
    ).toHaveLength(1);
    // Kept for the class test checks below; dismissed at the end.
  });

  it("refuses reports from a school that can't see the question, and from students", async () => {
    const student = await callAs(seed.users.aStudent, reports, {
      method: 'POST',
      body: { questionId: questions[2], reason: 'out_of_syllabus' },
    });
    expect(student.status).toBe(403);
    const missing = await callAs(teacher, reports, {
      method: 'POST',
      body: { questionId: id(), reason: 'out_of_syllabus' },
    });
    expect(missing.status).toBe(404);
  });
});

describe('class tests', () => {
  let testId = '';

  it('builds a test from chapters, skipping reported questions', async () => {
    const res = await create({
      name: 'Optics unit test',
      chapters: [{ chapterId: chapter, count: 10 }],
    });
    expect(res.status).toBe(201);
    testId = res.body.test.id;
    const ids = res.body.test.questions.map((q) => q.id);
    expect(ids).toHaveLength(5);
    expect(ids).not.toContain(questions[0]);
    expect(res.body.shortfalls).toEqual([{ chapterName: 'Optics', wanted: 10, found: 5 }]);
    expect(res.body.test.questions[0]?.chapterName).toBe('Optics');
  });

  it('picks by difficulty, preferring questions not used before', async () => {
    const res = await create({
      name: 'Hard ones',
      chapters: [{ chapterId: chapter, count: 2, difficulty: 'Hard' }],
    });
    expect(res.body.test.questions.every((q) => q.difficulty === 'Hard')).toBe(true);
    const empty = await create({ name: 'Nothing', chapters: [{ chapterId: other, count: 3 }] });
    expect(empty.status).toBe(409);
  });

  it('lists, renames, replaces and removes questions, and deletes', async () => {
    const list = await callAs<List>(teacher, tests);
    expect(list.body.tests.map((t) => t.name).sort()).toEqual(['Hard ones', 'Optics unit test']);

    const path = `${tests}/${testId}`;
    const renamed = await callAs<One>(teacher, path, { method: 'PATCH', body: { name: 'Unit 1' } });
    expect(renamed.body.test.name).toBe('Unit 1');

    // All five unreported questions are already in the test: no replacement left.
    const first = renamed.body.test.questions[0];
    const none = await callAs<One>(teacher, `${path}/questions/${first?.id}/replace`, {
      method: 'POST',
    });
    expect(none.status).toBe(409);

    const removed = await callAs<One>(teacher, `${path}/questions/${first?.id}`, {
      method: 'DELETE',
    });
    expect(removed.body.test.questions).toHaveLength(4);
    // Replacements keep the difficulty, so swap one that matches the removed question.
    const second = removed.body.test.questions.find((q) => q.difficulty === first?.difficulty);
    const slot = removed.body.test.questions.findIndex((q) => q.id === second?.id);
    const swapped = await callAs<One>(teacher, `${path}/questions/${second?.id}/replace`, {
      method: 'POST',
    });
    expect(swapped.status).toBe(200);
    // The removed question is the only one left that fits; it takes the same place.
    expect(swapped.body.test.questions.map((q) => q.id)).not.toContain(second?.id);
    expect(swapped.body.test.questions[slot]?.id).toBe(first?.id);

    expect((await callAs(teacher, path, { method: 'DELETE' })).status).toBe(200);
    expect((await callAs(teacher, path)).status).toBe(404);
  });

  it('builds and edits a long test (D1 takes only 100 values per statement)', async () => {
    const bulk = Array.from({ length: 120 }, () => id());
    await env.DB.batch(
      bulk.map((q, i) =>
        env.DB.prepare(
          `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
             created_at, source, option_image_urls, visual_type, sample_key, student_batch,
             figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
           values (?, ?, ?, '["a","b","c","d"]', 0, 'Easy', '2026', 'test', '{}', 'none', 0.5, 'regular', 0, 1,
             '{}', 'auto', '[]')`,
        ).bind(q, other, `Wave question ${i + 1}`),
      ),
    );
    const long = await create({ name: 'Long', chapters: [{ chapterId: other, count: 100 }] });
    expect(long.status).toBe(201);
    expect(long.body.test.questions).toHaveLength(100);
    const target = long.body.test.questions[50]?.id;
    const swapped = await callAs<One>(
      teacher,
      `${tests}/${long.body.test.id}/questions/${target}/replace`,
      { method: 'POST' },
    );
    expect(swapped.status).toBe(200);
    expect(new Set(swapped.body.test.questions.map((q) => q.id)).size).toBe(100);
    expect(swapped.body.test.questions.map((q) => q.id)).not.toContain(target);
  });

  it('keeps tests inside their school', async () => {
    const mine = await create({ name: 'Private', chapters: [{ chapterId: chapter, count: 1 }] });
    const other = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/tests/${mine.body.test.id}`,
    );
    expect(other.status).toBe(404);
    const wrongSchool = await callAs(seed.users.bTeacher, `${tests}/${mine.body.test.id}`);
    expect(wrongSchool.status).toBe(404);
    const student = await callAs(seed.users.aStudent, tests);
    expect(student.status).toBe(403);
  });

  it('lets an operator dismiss reports', async () => {
    const res = await callAs(operator, `/api/admin/question-reports/${questions[0]}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    expect((await callAs<Reports>(operator, '/api/admin/question-reports')).body.reports).toEqual(
      [],
    );
  });
});
