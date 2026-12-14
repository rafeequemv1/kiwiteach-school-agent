import { env } from 'cloudflare:workers';
import type {
  AttemptStatus,
  CreateExamResponse,
  ExamLobbyResponse,
  ExamResultsResponse,
  ExamReviewResponse,
  ExamSessionResponse,
  MyExamsResponse,
  SaveAnswersResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type Created = z.infer<typeof CreateExamResponse> & ErrorJson;
type Lobby = z.infer<typeof ExamLobbyResponse> & ErrorJson;
type Session = z.infer<typeof ExamSessionResponse> & ErrorJson;
type Results = z.infer<typeof ExamResultsResponse> & ErrorJson;
type Saved = z.infer<typeof SaveAnswersResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 4 }, () => id());
const teacher = seed.users.aTeacher;
const student = seed.users.aStudent;
const school = seed.schoolA;
let testId = '';

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Retake set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Waves', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
           difficulty, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, 'Why.', 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Wave ${i + 1}`),
    ),
  ]);
  const made = await callAs<{ test: { id: string } }>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name: 'Waves test', chapters: [{ chapterId: chapter, count: 4 }] },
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
const t = (code: string, rest = '') => `/api/online-tests/${code}${rest}`;
const attempt = (examId: string, rest: string) => `/api/online-tests/attempts/${examId}/${rest}`;
const allRight = Object.fromEntries(questions.map((q) => [q, 0]));

describe('online exam retakes', () => {
  it('allows up to the teacher’s number of attempts, each graded on its own', async () => {
    const { exam } = (await publish({ maxAttempts: 2 })).body;
    expect(exam).toMatchObject({ maxAttempts: 2, requireFullscreen: false, violationLimit: null });

    await callAs<Session>(student, t(exam.code, '/start'), { method: 'POST' });
    // Retaking before handing in is refused.
    const early = await callAs<ErrorJson>(student, t(exam.code, '/retake'), {
      method: 'POST',
      body: { attemptNo: 2 },
    });
    expect([early.status, early.body.error.code]).toEqual([409, 'retake_not_allowed']);
    await callAs<AttemptStatus>(student, attempt(exam.id, 'submit'), { method: 'POST' });

    const lobby = await callAs<Lobby>(student, t(exam.code));
    expect(lobby.body.canRetake).toBe(true);
    expect(lobby.body.attempts.map((a) => a.attemptNo)).toEqual([1]);

    const second = await callAs<Session>(student, t(exam.code, '/retake'), {
      method: 'POST',
      body: { attemptNo: 2 },
    });
    expect(second.status).toBe(200);
    expect(second.body.attempt).toMatchObject({ attemptNo: 2, status: 'in_progress' });
    expect(second.body.questions).toHaveLength(4);
    // Asking again (a double click) returns the same attempt.
    const again = await callAs<Session>(student, t(exam.code, '/retake'), {
      method: 'POST',
      body: { attemptNo: 2 },
    });
    expect(again.body.attempt.startedAt).toBe(second.body.attempt.startedAt);

    // Saves without the attempt number go to attempt 1, which is handed in.
    const wrongTry = await callAs<ErrorJson>(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: { answers: allRight },
    });
    expect(wrongTry.body.error.code).toBe('already_submitted');
    const saved = await callAs<Saved>(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: {
        answers: allRight,
        attempt: 2,
        integrity: { fullscreenExits: 1, tabSwitches: 2, clipboard: 0 },
      },
    });
    expect(saved.body.submitted).toBe(false);
    // Counters never go down.
    await callAs(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: {
        answers: allRight,
        attempt: 2,
        integrity: { fullscreenExits: 0, tabSwitches: 0, clipboard: 1 },
      },
    });
    const done = await callAs<AttemptStatus>(student, attempt(exam.id, 'submit?attempt=2'), {
      method: 'POST',
    });
    expect(done.body).toMatchObject({ attemptNo: 2, result: { score: 16 } });

    const none = await callAs<ErrorJson>(student, t(exam.code, '/retake'), {
      method: 'POST',
      body: { attemptNo: 3 },
    });
    expect([none.status, none.body.error.code]).toEqual([409, 'no_attempts_left']);
    expect((await callAs<Lobby>(student, t(exam.code))).body.canRetake).toBe(false);

    type Review = z.infer<typeof ExamReviewResponse>;
    const first = await callAs<Review>(student, t(exam.code, '/review?attempt=1'));
    expect([first.body.attemptNo, first.body.result.score]).toEqual([1, 0]);
    const latest = await callAs<Review>(student, t(exam.code, '/review'));
    expect([latest.body.attemptNo, latest.body.result.score]).toEqual([2, 16]);

    const mine = await callAs<z.infer<typeof MyExamsResponse>>(student, '/api/online-tests');
    expect(mine.body.exams.find((e) => e.exam.id === exam.id)).toMatchObject({
      attempt: { attemptNo: 2 },
      bestScore: 16,
    });

    const results = await callAs<Results>(teacher, `${exams}/${exam.id}`);
    expect(results.body.exam).toMatchObject({ started: 1, submitted: 1 });
    expect(results.body.students).toHaveLength(1);
    expect(results.body.students[0]).toMatchObject({
      attemptNo: 2,
      attempts: 2,
      bestScore: 16,
      integrity: { fullscreenExits: 1, tabSwitches: 2, clipboard: 1 },
      previous: [{ attemptNo: 1, score: 0, integrity: { fullscreenExits: 0 } }],
    });
  });

  it('hands an attempt in when it reaches the violation limit', async () => {
    const { exam } = (await publish({ requireFullscreen: true, violationLimit: 3 })).body;
    const started = await callAs<Session>(student, t(exam.code, '/start'), { method: 'POST' });
    expect(started.body.exam).toMatchObject({ requireFullscreen: true, violationLimit: 3 });
    const under = await callAs<Saved>(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: { answers: {}, integrity: { fullscreenExits: 1, tabSwitches: 1, clipboard: 0 } },
    });
    expect(under.body.submitted).toBe(false);
    const over = await callAs<Saved>(student, attempt(exam.id, 'answers'), {
      method: 'POST',
      body: {
        answers: { [questions[0] as string]: 0 },
        integrity: { fullscreenExits: 1, tabSwitches: 2, clipboard: 0 },
      },
    });
    expect(over.body.submitted).toBe(true);
    const results = await callAs<Results>(teacher, `${exams}/${exam.id}`);
    expect(results.body.students[0]).toMatchObject({
      status: 'submitted',
      submittedBy: 'integrity',
      score: 4,
      integrity: { fullscreenExits: 1, tabSwitches: 2, clipboard: 0 },
    });
  });

  it('refuses retakes to students the exam is not for, and results to other schools', async () => {
    const { exam } = (await publish({ maxAttempts: 3 })).body;
    const outsider = await callAs<ErrorJson>(seed.users.bStudent, t(exam.code, '/retake'), {
      method: 'POST',
      body: { attemptNo: 2 },
    });
    expect(outsider.status).toBe(409);
    expect(
      (await callAs(seed.users.bStudent, t(exam.code, '/start'), { method: 'POST' })).status,
    ).toBe(403);
    expect(
      (await callAs(seed.users.bTeacher, `/api/schools/${seed.schoolB}/online-exams/${exam.id}`))
        .status,
    ).toBe(404);
    expect((await callAs(student, `${exams}/${exam.id}`)).status).toBe(403);
  });
});
