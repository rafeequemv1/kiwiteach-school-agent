import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type {
  AttemptStatus,
  CreateExamResponse,
  ExamLobbyResponse,
  ExamResultsResponse,
  ExamReviewResponse,
  ExamSessionResponse,
  MyExamsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import type { AttemptStart } from '../src/exams/attempt';
import { grade } from '../src/exams/grade';
import { callAs, type ErrorJson, seed } from './support';

type Created = z.infer<typeof CreateExamResponse> & ErrorJson;
type Lobby = z.infer<typeof ExamLobbyResponse> & ErrorJson;
type Session = z.infer<typeof ExamSessionResponse> & ErrorJson;
type Results = z.infer<typeof ExamResultsResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
// Five questions; the last has no answer, so exams leave it out.
const questions = Array.from({ length: 5 }, () => id());
const KEY: Record<string, number> = {};
const teacher = seed.users.aTeacher;
// A student of the school; the exams here are set for no class, so any
// student of the school may take them with the code.
const student = seed.users.aStudent;
const school = seed.schoolA;
let testId = '';

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Optics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) => {
      const answer = i < 4 ? i : null;
      if (answer !== null) KEY[q] = answer;
      return env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
           difficulty, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', ?, 'Because.', 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`, answer);
    }),
  ]);
  const made = await callAs<{ test: { id: string } }>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name: 'Optics test', chapters: [{ chapterId: chapter, count: 5 }] },
  });
  testId = made.body.test.id;
});

const now = () => Math.floor(Date.now() / 1000);
const exams = `/api/schools/${school}/online-exams`;
const publish = (over: Record<string, unknown> = {}) =>
  callAs<Created>(teacher, exams, {
    method: 'POST',
    body: {
      testId,
      name: 'Optics online',
      opensAt: now() - 60,
      closesAt: now() + 3600,
      durationMinutes: 30,
      marksCorrect: 4,
      marksWrong: 1,
      shuffle: true,
      results: 'on_submit',
      ...over,
    },
  });
/** Moves an exam's window into the past, as if it had closed over a minute ago. */
const closeExam = (examId: string) =>
  env.DB.prepare('update online_exams set opens_at = ?, closes_at = ? where id = ?')
    .bind(now() - 7200, now() - 60, examId)
    .run();
const t = (code: string, rest = '') => `/api/online-tests/${code}${rest}`;
const attempt = (examId: string, rest: string) => `/api/online-tests/attempts/${examId}/${rest}`;

describe('grading', () => {
  it('scores right, wrong and blank answers with negative marking', () => {
    expect(grade({ a: 0, b: 1, c: 2 }, { a: 0, b: 3, x: 1 }, { correct: 4, wrong: 1 })).toEqual({
      score: 3,
      maxScore: 12,
      correct: 1,
      wrong: 1,
      unattempted: 1,
    });
  });
});

describe('online exams', () => {
  it('publishes, lets a student take it by code, grades on the server, and reports', async () => {
    const created = await publish();
    expect(created.status).toBe(201);
    expect(created.body.skipped).toBe(1);
    const { exam } = created.body;
    expect(exam).toMatchObject({ questionCount: 4, maxScore: 16, started: 0, submitted: 0 });
    expect(exam.code).toMatch(/^[A-Z2-9]{10}$/);

    const lobby = await callAs<Lobby>(student, t(exam.code));
    expect(lobby.status).toBe(200);
    expect(lobby.body.attempt).toBeNull();
    expect(lobby.body.exam.schoolName).toBe('Alpha School');

    const started = await callAs<Session>(student, t(exam.code, '/start'), { method: 'POST' });
    expect(started.status).toBe(200);
    expect(started.body.questions).toHaveLength(4);
    // No answer or explanation reaches the student during the exam.
    const raw = JSON.stringify(started.body.questions);
    expect(raw).not.toContain('correctIndex');
    expect(raw).not.toContain('Because.');
    const again = await callAs<Session>(student, t(exam.code, '/start'), { method: 'POST' });
    expect(again.body.attempt.deadline).toBe(started.body.attempt.deadline);
    expect(again.body.questions.map((q) => q.id)).toEqual(started.body.questions.map((q) => q.id));

    const [q1, q2, q3] = Object.keys(KEY) as [string, string, string];
    const answers = { [q1]: KEY[q1], [q2]: KEY[q2], [q3]: ((KEY[q3] as number) + 1) % 4, nope: 1 };
    const saved = await callAs(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: { answers },
    });
    expect(saved.status).toBe(200);
    const resumed = await callAs<Session>(student, t(exam.code, '/session'));
    expect(Object.keys(resumed.body.answers).sort()).toEqual([q1, q2, q3].sort());

    const submitted = await callAs<AttemptStatus>(student, attempt(exam.id, 'submit'), {
      method: 'POST',
    });
    expect(submitted.body).toMatchObject({
      status: 'submitted',
      result: { score: 7, maxScore: 16, correct: 2, wrong: 1, unattempted: 1 },
    });
    const late = await callAs<ErrorJson>(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: { answers },
    });
    expect([late.status, late.body.error.code]).toEqual([409, 'already_submitted']);

    // The score shows on submit, but the answers wait until the exam closes.
    type Review = z.infer<typeof ExamReviewResponse>;
    const review = await callAs<Review>(student, t(exam.code, '/review'));
    expect(review.body.answersAt).toBe(exam.closesAt + 30);
    expect(review.body.result.score).toBe(7);
    expect(review.body.questions.find((q) => q.id === q3)).toMatchObject({
      correctIndex: null,
      chosen: answers[q3],
      explanation: null,
    });
    expect(JSON.stringify(review.body)).not.toContain('Because.');
    const mine = await callAs<z.infer<typeof MyExamsResponse>>(student, '/api/online-tests');
    expect(mine.body.exams.map((e) => [e.exam.id, e.attempt.result?.score])).toEqual([
      [exam.id, 7],
    ]);

    const results = await callAs<Results>(teacher, `${exams}/${exam.id}`);
    expect(results.body.exam).toMatchObject({ started: 1, submitted: 1 });
    expect(results.body.students).toMatchObject([{ score: 7, submittedBy: 'student' }]);
    expect(results.body.questions.find((q) => q.questionId === q3)).toMatchObject({
      answered: 1,
      correct: 0,
    });
    // Once closed (and the grace for late saves is over), the answers show.
    await closeExam(exam.id);
    const after = await callAs<Review>(student, t(exam.code, '/review'));
    expect(after.body.questions.find((q) => q.id === q3)).toMatchObject({
      correctIndex: KEY[q3],
      chosen: answers[q3],
      explanation: 'Because.',
    });

    // Other schools' staff cannot see it.
    const outsider = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/online-exams/${exam.id}`,
    );
    expect(outsider.status).toBe(404);
    // Students cannot manage the school's exams.
    expect((await callAs(seed.users.aStudent, exams)).status).toBe(403);
  });

  it('holds results until the window closes when asked', async () => {
    const { exam } = (await publish({ results: 'after_close' })).body;
    await callAs(student, t(exam.code, '/start'), { method: 'POST' });
    const done = await callAs<AttemptStatus>(student, attempt(exam.id, 'submit'), {
      method: 'POST',
    });
    expect(done.body).toMatchObject({ status: 'submitted', result: null });
    const review = await callAs<ErrorJson>(student, t(exam.code, '/review'));
    expect(review.body.error.code).toBe('results_not_ready');
  });

  it('refuses starting before the exam opens, and unknown codes', async () => {
    const { exam } = (await publish({ opensAt: now() + 600 })).body;
    const early = await callAs<ErrorJson>(student, t(exam.code, '/start'), { method: 'POST' });
    expect([early.status, early.body.error.code]).toEqual([409, 'exam_not_open']);
    expect((await callAs(student, t('ABCDEFGHJK'))).status).toBe(404);
    expect((await callAs(student, attempt(exam.id, 'submit'), { method: 'POST' })).status).toBe(
      404,
    );
  });

  it('submits by itself when time runs out, keeping saved answers', async () => {
    const { exam } = (await publish()).body;
    await callAs(student, t(exam.code, '/start'), { method: 'POST' });
    const [q1] = Object.keys(KEY) as [string];
    await callAs(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: { answers: { [q1]: KEY[q1] } },
    });
    const stub = env.EXAM_ATTEMPT.get(env.EXAM_ATTEMPT.idFromName(`${exam.id}:${student}`));
    // Move the deadline into the past, as if the student had walked away.
    await runInDurableObject(stub, async (_obj, state) => {
      const meta = (await state.storage.get<AttemptStart>('meta')) as AttemptStart;
      await state.storage.put('meta', { ...meta, deadline: now() - 120 });
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const results = await callAs<Results>(teacher, `${exams}/${exam.id}`);
    expect(results.body.students).toMatchObject([
      { status: 'submitted', submittedBy: 'time', score: 4, correct: 1, unattempted: 3 },
    ]);
  });

  it('lets only school admins delete an exam, never while it runs, and audits it', async () => {
    const owner = seed.users.aOwner;
    const running = (await publish()).body.exam;
    await callAs(student, t(running.code, '/start'), { method: 'POST' });
    const byTeacher = await callAs<ErrorJson>(teacher, `${exams}/${running.id}`, {
      method: 'DELETE',
    });
    expect([byTeacher.status, byTeacher.body.error.code]).toEqual([403, 'forbidden']);
    const live = await callAs<ErrorJson>(owner, `${exams}/${running.id}`, { method: 'DELETE' });
    expect([live.status, live.body.error.code]).toEqual([409, 'exam_running']);
    // Still running in the grace after closing, while late saves are accepted.
    await env.DB.prepare('update online_exams set opens_at = ?, closes_at = ? where id = ?')
      .bind(now() - 7200, now() - 5, running.id)
      .run();
    expect((await callAs(owner, `${exams}/${running.id}`, { method: 'DELETE' })).status).toBe(409);
    // Another school's owner cannot reach it.
    const outsider = await callAs(
      seed.users.bOwner,
      `/api/schools/${seed.schoolB}/online-exams/${running.id}`,
      { method: 'DELETE' },
    );
    expect(outsider.status).toBe(404);

    await closeExam(running.id);
    expect((await callAs(owner, `${exams}/${running.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await callAs(student, t(running.code))).status).toBe(404);
    expect(await env.FILES.get(`online-exams/${running.id}/key.json`)).toBeNull();
    const audit = await env.DB.prepare(
      "select actor_id, school_id from audit_log where action = 'exam.delete' and target = ?",
    )
      .bind(running.id)
      .first();
    expect(audit).toEqual({ actor_id: owner, school_id: school });

    // One that has not opened yet can go too.
    const upcoming = (await publish({ opensAt: now() + 600 })).body.exam;
    expect((await callAs(owner, `${exams}/${upcoming.id}`, { method: 'DELETE' })).status).toBe(200);
  });
});
