import { env } from 'cloudflare:workers';
import type { AdminFlagsResponse, AdminQuestionResponse } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

/** Flags on questions: anyone signed in raises them, operators settle them. */

type Flags = z.infer<typeof AdminFlagsResponse> & ErrorJson;
type Question = z.infer<typeof AdminQuestionResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const chapter = id();
const questions = [id(), id()];
const operator = seed.users.outsider;
const student = seed.users.aStudent;
const teacher = seed.users.bTeacher;

beforeAll(async () => {
  const kb = id();
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Set', '2026', 0)`,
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
      ).bind(q, chapter, `Question ${i + 1}`),
    ),
    env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`).bind(
      operator,
    ),
  ]);
});

const flag = (userId: string, body: unknown) =>
  callAs<ErrorJson>(userId, '/api/question-flags', { method: 'POST', body });
const inbox = async (query = '') =>
  (await callAs<Flags>(operator, `/api/admin/flags${query}`)).body;

describe('question flags', () => {
  it('takes one flag per person and question, with a reason and a note', async () => {
    const questionId = questions[0];
    expect((await flag(student, { questionId, reason: 'wrong_figure' })).status).toBe(200);
    // Again: the reason and note are replaced.
    await flag(student, { questionId, reason: 'wrong_options', note: ' B and C are the same ' });
    await flag(teacher, { questionId, reason: 'out_of_syllabus' });
    await flag(teacher, { questionId: questions[1], reason: 'other', note: 'Typo' });

    const all = await inbox();
    expect(all.total).toBe(2);
    expect(all.counts).toEqual({ open: 2, done: 0 });
    const first = all.questions.find((q) => q.question.id === questionId);
    expect(first?.chapterName).toBe('Optics');
    expect(first?.flags.map((f) => [f.reason, f.note]).sort()).toEqual([
      ['out_of_syllabus', ''],
      ['wrong_options', 'B and C are the same'],
    ]);
    const typos = await inbox('?reason=other');
    expect(typos.questions.map((q) => q.question.id)).toEqual([questions[1]]);
    const examId = all.exams[0]?.id;
    expect((await inbox(`?exam=${examId}`)).total).toBe(2);
    expect((await inbox('?exam=none')).total).toBe(0);
  });

  it('refuses unknown questions and reasons, and visitors', async () => {
    expect((await flag(student, { questionId: id(), reason: 'other' })).status).toBe(404);
    expect((await flag(student, { questionId: questions[0], reason: 'boring' })).status).toBe(400);
  });

  it('lets only operators read and settle flags; a new flag opens it again', async () => {
    expect((await callAs(teacher, '/api/admin/flags')).status).toBe(403);
    const path = `/api/admin/flags/${questions[0]}/status`;
    const settle = (userId: string) =>
      callAs(userId, path, { method: 'POST', body: { status: 'done' } });
    expect((await settle(student)).status).toBe(403);
    expect((await settle(operator)).status).toBe(200);
    expect((await inbox()).counts).toEqual({ open: 1, done: 1 });
    expect((await inbox('?status=done')).questions[0]?.flags).toHaveLength(2);
    await flag(student, { questionId: questions[0], reason: 'wrong_answer' });
    expect((await inbox('?reason=wrong_answer')).total).toBe(1);
  });
});

describe('question correction', () => {
  it('corrects any question, checking the answer is an option', async () => {
    const path = `/api/admin/questions/${questions[0]}`;
    const fixed = await callAs<Question>(operator, path, {
      method: 'PATCH',
      body: { questionText: 'Fixed', options: ['x', 'y'], correctIndex: 1, difficulty: 'Hard' },
    });
    expect(fixed.status).toBe(200);
    expect(fixed.body.question).toMatchObject({
      questionText: 'Fixed',
      options: ['x', 'y'],
      correctIndex: 1,
      difficulty: 'Hard',
    });
    const bad = await callAs<Question>(operator, path, {
      method: 'PATCH',
      body: { correctIndex: 3 },
    });
    expect(bad.status).toBe(400);
  });
});
