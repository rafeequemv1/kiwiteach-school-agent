import { env } from 'cloudflare:workers';
import type {
  AttemptStatus,
  CreateExamResponse,
  ExamReviewResponse,
  ExamSessionResponse,
  ExamsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { cleanAnswers, grade } from '../src/exams/grade';
import {
  inShownOrder,
  optionOrders,
  optionPermutation,
  optionSeed,
  toPublished,
  toShown,
} from '../src/exams/option-order';
import { callAs, type ErrorJson, seed } from './support';

/** Online exams after publishing: window edits, shuffled options, folders and copies. */

type Created = z.infer<typeof CreateExamResponse> & ErrorJson;
type Session = z.infer<typeof ExamSessionResponse> & ErrorJson;
type Review = z.infer<typeof ExamReviewResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 4 }, () => id());
const OPTIONS = ['alpha', 'beta', 'gamma', 'delta'];
const KEY: Record<string, number> = {};
const { aTeacher: teacher, aStudent: student, bTeacher } = seed.users;
const school = seed.schoolA;
const exams = `/api/schools/${school}/online-exams`;
let testId = '';

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Waves', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) => {
      KEY[q] = (i + 1) % 4;
      return env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
           difficulty, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, ?, ?, 'Because.', 'Easy', '2026', 'test', '{"1":"https://x/b.png"}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`, JSON.stringify(OPTIONS), KEY[q]);
    }),
  ]);
  const made = await callAs<{ test: { id: string } }>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name: 'Waves test', chapters: [{ chapterId: chapter, count: 4 }] },
  });
  testId = made.body.test.id;
});

const now = () => Math.floor(Date.now() / 1000);
const publish = (over: Record<string, unknown> = {}) =>
  callAs<Created>(teacher, exams, {
    method: 'POST',
    body: {
      testId,
      name: 'Waves online',
      opensAt: now() - 60,
      closesAt: now() + 3600,
      durationMinutes: 30,
      marksCorrect: 4,
      marksWrong: 1,
      shuffle: false,
      results: 'on_submit',
      ...over,
    },
  });

describe('option order', () => {
  it('is a fixed permutation per seed and question', () => {
    const a = optionPermutation('seed', 'q1', 4);
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
    expect(optionPermutation('seed', 'q1', 4)).toEqual(a);
    // Different attempts mostly see different orders.
    const orders = new Set(
      Array.from({ length: 20 }, (_, i) => optionPermutation(`s${i}`, 'q1', 4).join()),
    );
    expect(orders.size).toBeGreaterThan(5);
  });

  it('grades shuffled answers exactly as published ones', async () => {
    const seedHex = await optionSeed('secret', 'exam', 'user', 1);
    expect(seedHex).toMatch(/^[0-9a-f]{64}$/);
    expect(await optionSeed('secret', 'exam', 'user', 2)).not.toBe(seedHex);
    const paper = questions.map((q) => ({ id: q, options: OPTIONS, optionImageUrls: {} }));
    const orders = optionOrders(seedHex, paper);
    // The student picks the right text on their screen for all but the last question.
    const shownAnswers: Record<string, number> = {};
    for (const [i, q] of questions.entries()) {
      const shown = inShownOrder(paper[i] as (typeof paper)[number], orders[q]);
      const right = OPTIONS[KEY[q] as number] as string;
      const wrong = OPTIONS[((KEY[q] as number) + 1) % 4] as string;
      shownAnswers[q] = shown.options.indexOf(i < 3 ? right : wrong);
    }
    const published = cleanAnswers(
      toPublished(shownAnswers, orders),
      Object.fromEntries(questions.map((q) => [q, 4])),
    );
    expect(grade(KEY, published, { correct: 4, wrong: 1 })).toMatchObject({
      score: 11,
      correct: 3,
      wrong: 1,
    });
    expect(toShown(published, orders)).toEqual(shownAnswers);
    // An index past the options is dropped, never mapped onto a real option.
    expect(toPublished({ [questions[0] as string]: 7 }, orders)).toEqual({});
  });
});

describe('shuffled options in an exam', () => {
  it('shows each student their own order, grades and reviews correctly, no key leaks', async () => {
    const created = await publish({ shuffleOptions: true });
    expect(created.status).toBe(201);
    const { exam } = created.body;
    expect(exam.shuffleOptions).toBe(true);
    const started = await callAs<Session>(student, `/api/online-tests/${exam.code}/start`, {
      method: 'POST',
    });
    expect(started.status).toBe(200);
    const raw = JSON.stringify(started.body.questions);
    expect(raw).not.toContain('correctIndex');
    expect(raw).not.toContain('Because.');
    const answers: Record<string, number> = {};
    for (const q of started.body.questions) {
      expect([...q.options].sort()).toEqual([...OPTIONS].sort());
      // The picture stays with its option ("beta").
      expect(q.optionImageUrls[String(q.options.indexOf('beta'))]).toBe('https://x/b.png');
      answers[q.id] = q.options.indexOf(OPTIONS[KEY[q.id] as number] as string);
    }
    const again = await callAs<Session>(student, `/api/online-tests/${exam.code}/session`);
    expect(again.body.questions.map((q) => q.options)).toEqual(
      started.body.questions.map((q) => q.options),
    );
    await callAs(student, `/api/online-tests/attempts/${exam.id}/answers`, {
      method: 'POST',
      body: { answers },
    });
    const resumed = await callAs<Session>(student, `/api/online-tests/${exam.code}/session`);
    expect(resumed.body.answers).toEqual(answers);
    const done = await callAs<AttemptStatus>(
      student,
      `/api/online-tests/attempts/${exam.id}/submit`,
      { method: 'POST' },
    );
    expect(done.body.result).toMatchObject({ score: 16, correct: 4, wrong: 0 });

    await env.DB.prepare('update online_exams set opens_at = ?, closes_at = ? where id = ?')
      .bind(now() - 7200, now() - 60, exam.id)
      .run();
    const review = await callAs<Review>(student, `/api/online-tests/${exam.code}/review`);
    for (const q of review.body.questions) {
      expect(q.chosen).toBe(q.correctIndex);
      expect(q.options[q.correctIndex as number]).toBe(OPTIONS[KEY[q.id] as number]);
    }
  });
});

describe('editing the window', () => {
  it('moves an exam that has not opened, with a new duration', async () => {
    const { exam } = (await publish({ opensAt: now() + 600, closesAt: now() + 4200 })).body;
    const opensAt = now() + 7200;
    const res = await callAs<Created>(teacher, `${exams}/${exam.id}`, {
      method: 'PATCH',
      body: { opensAt, closesAt: opensAt + 3600, durationMinutes: 45 },
    });
    expect(res.status).toBe(200);
    expect(res.body.exam).toMatchObject({ opensAt, durationMinutes: 45 });
    const short = await callAs<ErrorJson>(teacher, `${exams}/${exam.id}`, {
      method: 'PATCH',
      body: { opensAt, closesAt: opensAt + 600, durationMinutes: 45 },
    });
    expect(short.status).toBe(400);
  });

  it('refuses once the exam opened, other schools and students', async () => {
    const { exam } = (await publish()).body;
    const body = { opensAt: now() + 600, closesAt: now() + 7200 };
    const open = await callAs<ErrorJson>(teacher, `${exams}/${exam.id}`, { method: 'PATCH', body });
    expect([open.status, open.body.error.code]).toEqual([409, 'exam_started']);
    const other = await callAs(bTeacher, `/api/schools/${seed.schoolB}/online-exams/${exam.id}`, {
      method: 'PATCH',
      body,
    });
    expect(other.status).toBe(404);
    expect((await callAs(student, `${exams}/${exam.id}`, { method: 'PATCH', body })).status).toBe(
      403,
    );
  });
});

describe('folders and copies', () => {
  it('files exams in class test folders and copies one with a new code', async () => {
    const folder = await callAs<{ folder: { id: string } }>(
      teacher,
      `/api/schools/${school}/test-folders`,
      { method: 'POST', body: { name: 'Term 1', parentId: null } },
    );
    expect(folder.status).toBe(201);
    const folderId = folder.body.folder.id;
    const { exam } = (await publish({ folderId, shuffleOptions: true })).body;
    expect(exam.folderId).toBe(folderId);

    const moved = await callAs<Created>(teacher, `${exams}/${exam.id}/folder`, {
      method: 'PATCH',
      body: { folderId: null },
    });
    expect(moved.body.exam.folderId).toBeNull();
    const badFolder = await callAs<ErrorJson>(teacher, `${exams}/${exam.id}/folder`, {
      method: 'PATCH',
      body: { folderId: id() },
    });
    expect(badFolder.status).toBe(404);

    const opensAt = now() + 3600;
    const copy = await callAs<Created>(teacher, `${exams}/${exam.id}/duplicate`, {
      method: 'POST',
      body: { name: 'Waves again', opensAt, closesAt: opensAt + 3600, folderId },
    });
    expect(copy.status).toBe(201);
    expect(copy.body.exam).toMatchObject({
      name: 'Waves again',
      questionCount: 4,
      shuffleOptions: true,
      folderId,
      started: 0,
    });
    expect(copy.body.exam.code).not.toBe(exam.code);
    expect(await env.FILES.get(`online-exams/${copy.body.exam.id}/key.json`)).not.toBeNull();
    const list = await callAs<z.infer<typeof ExamsResponse>>(teacher, exams);
    expect(list.body.exams.some((e) => e.id === copy.body.exam.id)).toBe(true);

    const outsider = await callAs(
      bTeacher,
      `/api/schools/${seed.schoolB}/online-exams/${exam.id}/duplicate`,
      { method: 'POST', body: { name: 'X', opensAt, closesAt: opensAt + 3600 } },
    );
    expect(outsider.status).toBe(404);
    const byStudent = await callAs(student, `${exams}/${exam.id}/duplicate`, {
      method: 'POST',
      body: { name: 'X', opensAt, closesAt: opensAt + 3600 },
    });
    expect(byStudent.status).toBe(403);
  });
});
