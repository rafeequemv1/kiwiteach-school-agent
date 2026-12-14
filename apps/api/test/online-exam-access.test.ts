import { runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type {
  ClassResponse,
  CreateExamResponse,
  ExamLobbyResponse,
  ExamSessionResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import type { Bindings } from '../src/env';
import { callAs, callWith, type ErrorJson, seed, sessionFor } from './support';

/** Who may sit an online exam, and recovering an attempt whose start failed half way. */

type Created = z.infer<typeof CreateExamResponse> & ErrorJson;
type Session = z.infer<typeof ExamSessionResponse> & ErrorJson;
type Lobby = z.infer<typeof ExamLobbyResponse> & ErrorJson;
type OneClass = z.infer<typeof ClassResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const now = () => Math.floor(Date.now() / 1000);
const kb = id();
const chapter = id();
const questions = Array.from({ length: 3 }, () => id());
const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const base = `/api/schools/${school}`;
// Students who join classes of school A with the class codes.
const assigned = id();
const otherClass = id();
let testId = '';
let classId = '';
let otherClassId = '';

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (?, 's', 'c', ?, 'Waves', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
           difficulty, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', ?, 'Because.', 'Easy', '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Question ${i + 1}`, i),
    ),
  ]);
  const made = await callAs<{ test: { id: string } }>(teacher, `${base}/tests`, {
    method: 'POST',
    body: { name: 'Waves test', chapters: [{ chapterId: chapter, count: 3 }] },
  });
  testId = made.body.test.id;
  const join = async (name: string, user: string) => {
    const klass = (
      await callAs<OneClass>(teacher, `${base}/classes`, { method: 'POST', body: { name } })
    ).body.class;
    await sessionFor(user);
    const joined = await callAs(user, `/api/codes/${klass.joinCode}/join`, { method: 'POST' });
    expect(joined.status).toBe(200);
    return klass.id;
  };
  classId = await join('11 A', assigned);
  otherClassId = await join('11 B', otherClass);
});

const publish = (over: Record<string, unknown> = {}) =>
  callAs<Created>(teacher, `${base}/online-exams`, {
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
const start = (user: string, code: string) =>
  callAs<Session>(user, `/api/online-tests/${code}/start`, { method: 'POST' });

describe('who may sit an online exam', () => {
  it('lets only students of the classes it is set for start it', async () => {
    const { exam } = (await publish({ classIds: [classId] })).body;
    for (const user of [
      seed.users.outsider, // knows the code, belongs to no school
      seed.users.bStudent, // a student of another school
      otherClass, // a student of this school in another class
      seed.users.aStudent, // a student of this school on no class
    ]) {
      const res = await start(user, exam.code);
      expect([res.status, res.body.error?.code]).toEqual([403, 'exam_not_assigned']);
    }
    // Refused starts leave no attempt behind.
    const lobby = await callAs<Lobby>(otherClass, `/api/online-tests/${exam.code}`);
    expect(lobby.body.attempt).toBeNull();

    const ok = await start(assigned, exam.code);
    expect(ok.status).toBe(200);
    expect(ok.body.questions).toHaveLength(3);
    // Staff of the school may try it (a preview).
    expect((await start(teacher, exam.code)).status).toBe(200);
    // Another school's staff may not.
    expect((await start(seed.users.bTeacher, exam.code)).status).toBe(403);
  });

  it('lets any student of the school start one set for no class, and nobody else', async () => {
    const { exam } = (await publish()).body;
    expect((await start(seed.users.bStudent, exam.code)).status).toBe(403);
    expect((await start(seed.users.outsider, exam.code)).status).toBe(403);
    expect((await start(otherClass, exam.code)).status).toBe(200);
    expect((await start(seed.users.aStudent, exam.code)).status).toBe(200);
  });

  it('keeps the class for exams set for several', async () => {
    const { exam } = (await publish({ classIds: [classId, otherClassId] })).body;
    expect((await start(otherClass, exam.code)).status).toBe(200);
    expect((await start(seed.users.aStudent, exam.code)).status).toBe(403);
  });
});

describe('a start that failed half way', () => {
  it('starts the attempt object before recording the attempt, so a retry recovers', async () => {
    const { exam } = (await publish({ classIds: [classId] })).body;
    // The attempt object fails once, as if the network dropped.
    let failNext = true;
    const flaky = {
      idFromName: (name: string) => env.EXAM_ATTEMPT.idFromName(name),
      get: (objectId: DurableObjectId) => {
        const real = env.EXAM_ATTEMPT.get(objectId);
        return new Proxy(real, {
          get(target, prop) {
            if (prop === 'begin' && failNext) {
              failNext = false;
              return () => Promise.reject(new Error('network lost'));
            }
            const value = Reflect.get(target, prop);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      },
    } as unknown as Bindings['EXAM_ATTEMPT'];
    const failed = await callWith({ EXAM_ATTEMPT: flaky }, `/api/online-tests/${exam.code}/start`, {
      method: 'POST',
      session: await sessionFor(assigned),
    });
    expect(failed.status).toBe(500);
    // Nothing recorded, so the student sees Start again rather than a blank test.
    const lobby = await callAs<Lobby>(assigned, `/api/online-tests/${exam.code}`);
    expect(lobby.body.attempt).toBeNull();
    const retried = await start(assigned, exam.code);
    expect(retried.status).toBe(200);
    expect(retried.body.questions).toHaveLength(3);
  });

  it('begins a missing attempt object again with the recorded deadline', async () => {
    const { exam } = (await publish({ classIds: [classId] })).body;
    const first = await start(assigned, exam.code);
    expect(first.body.questions).toHaveLength(3);
    // An attempt recorded by an older version whose object never began.
    const stub = env.EXAM_ATTEMPT.get(env.EXAM_ATTEMPT.idFromName(`${exam.id}:${assigned}`));
    await runInDurableObject(stub, (_obj, state) => state.storage.deleteAll());
    const resumed = await callAs<Session>(assigned, `/api/online-tests/${exam.code}/session`);
    expect(resumed.status).toBe(200);
    expect(resumed.body.questions).toHaveLength(3);
    expect(resumed.body.attempt).toMatchObject({
      status: 'in_progress',
      deadline: first.body.attempt.deadline,
      startedAt: first.body.attempt.startedAt,
    });
    const again = await start(assigned, exam.code);
    expect(again.body.questions.map((q) => q.id)).toEqual(resumed.body.questions.map((q) => q.id));
    const saved = await callAs(assigned, `/api/online-tests/attempts/${exam.id}/answers`, {
      method: 'POST',
      body: { answers: { [questions[0] as string]: 0 } },
    });
    expect(saved.status).toBe(200);
  });
  it('records the result even when the attempt row was never written', async () => {
    const { exam } = (await publish({ classIds: [classId] })).body;
    expect((await start(assigned, exam.code)).status).toBe(200);
    // As if the D1 insert after begin() failed and the student never came back.
    await env.DB.prepare('delete from exam_attempts where exam_id = ? and user_id = ?')
      .bind(exam.id, assigned)
      .run();
    const stub = env.EXAM_ATTEMPT.get(env.EXAM_ATTEMPT.idFromName(`${exam.id}:${assigned}`));
    expect(await stub.submit()).not.toBeNull();
    const row = await env.DB.prepare(
      'select status, school_id, score from exam_attempts where exam_id = ? and user_id = ?',
    )
      .bind(exam.id, assigned)
      .first<{ status: string; school_id: string; score: number }>();
    expect(row).toMatchObject({ status: 'submitted', school_id: school });
  });
});
