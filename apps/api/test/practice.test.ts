import { env } from 'cloudflare:workers';
import type {
  ExclusionResponse,
  PracticeChaptersResponse,
  PracticeHistoryResponse,
  PracticeSetResponse,
  StudentReportResponse,
  SyllabusTopicsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, seed } from './support';

type PracticeSet = z.infer<typeof PracticeSetResponse> & ErrorJson;
type Chapters = z.infer<typeof PracticeChaptersResponse> & ErrorJson;

const id = () => crypto.randomUUID();
const kb = id();
const optics = id();
const waves = id();
// Ten questions in Optics: five on "Lenses", five on "Mirrors". Two in Waves.
const opticsQs = Array.from({ length: 10 }, () => id());
const wavesQs = [id(), id()];
const school = seed.schoolA;
const student = seed.users.aStudent;
const teacher = seed.users.aTeacher;
const base = `/api/schools/${school}`;

const question = (q: string, chapter: string, topic: string, i: number) =>
  env.DB.prepare(
    `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, explanation,
       difficulty, topic_tag, created_at, source, option_image_urls, visual_type, sample_key, student_batch,
       figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
     values (?, ?, ?, '["a","b","c","d"]', 1, 'Since.', ?, ?, '2026', 'test', '{}', 'none', 0.5,
       'regular', 0, 1, '{}', 'auto', '[]')`,
  ).bind(q, chapter, `Q ${i}`, i % 2 ? 'Hard' : 'Easy', topic);

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Practice set', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, subject_name, class_id, kb_id, name, created_at)
       values (?, 's', 'Physics', 'c', ?, 'Optics', '2026'), (?, 's', 'Physics', 'c', ?, 'Waves', '2026')`,
    ).bind(optics, kb, waves, kb),
    ...opticsQs.map((q, i) => question(q, optics, i < 5 ? 'Lenses' : 'Mirrors', i)),
    ...wavesQs.map((q, i) => question(q, waves, 'Sound', i)),
  ]);
});

const start = (body: Record<string, unknown>, user = student) =>
  callAs<PracticeSet>(user, `${base}/practice`, {
    method: 'POST',
    body: { chapterIds: [optics], count: 5, feedback: 'end', ...body },
  });

describe('practice', () => {
  it('builds a set from the school’s banks, keeps the key until submit, and grades', async () => {
    const chapters = await callAs<Chapters>(student, `${base}/practice/chapters`);
    expect(chapters.body.chapters.map((c) => c.name)).toEqual(
      expect.arrayContaining(['Optics', 'Waves']),
    );

    const first = await start({});
    expect(first.status).toBe(201);
    expect(first.body.questions).toHaveLength(5);
    expect(first.body.questions.every((q) => q.correctIndex === null)).toBe(true);
    expect(JSON.stringify(first.body)).not.toContain('Since.');

    // Questions not yet practised come first: the next five are the other five.
    const second = await start({});
    const firstIds = new Set(first.body.questions.map((q) => q.id));
    expect(second.body.questions.some((q) => firstIds.has(q.id))).toBe(false);

    const [a, b] = first.body.questions as unknown as [{ id: string }, { id: string }];
    const done = await callAs<PracticeSet>(
      student,
      `${base}/practice/${first.body.practice.id}/submit`,
      { method: 'POST', body: { answers: { [a.id]: 1, [b.id]: 0 } } },
    );
    expect(done.body.practice).toMatchObject({
      status: 'submitted',
      correct: 1,
      wrong: 1,
      unattempted: 3,
    });
    expect(done.body.questions[0]).toMatchObject({ correctIndex: 1, explanation: 'Since.' });

    const instant = await start({ feedback: 'instant', difficulty: 'Hard', chapterIds: [waves] });
    expect(instant.body.questions.map((q) => q.correctIndex)).toEqual([1]);

    type History = z.infer<typeof PracticeHistoryResponse>;
    const history = await callAs<History>(student, `${base}/practice`);
    expect(history.body.sessions).toHaveLength(3);
    expect(history.body.left).toBe(27);

    // Another student cannot open it; another school's member gets 404.
    const other = await callAs(seed.users.both, `${base}/practice/${first.body.practice.id}`);
    expect(other.status).toBe(404);
    expect((await callAs(seed.users.bStudent, `${base}/practice/chapters`)).status).toBe(404);
  });

  it('leaves out old-syllabus questions and removed chapters', async () => {
    const [current, old, gone] = [id(), id(), id()];
    const mirrors = id();
    await env.DB.batch([
      env.DB.prepare(
        `insert into chapters (id, subject_id, subject_name, class_id, kb_id, name, created_at, status)
         values (?, 's', 'Physics', 'c', ?, 'Syllabus check', '2026', null),
                (?, 's', 'Physics', 'c', ?, 'Gone chapter', '2026', 'removed')`,
      ).bind(mirrors, kb, gone, kb),
      question(current, mirrors, 'Now', 1),
      question(old, mirrors, 'Then', 2),
    ]);
    await env.DB.prepare(
      "update questions set meta = json_set(meta, '$.syllabus', 'old') where id = ?",
    )
      .bind(old)
      .run();
    const set = await start({ chapterIds: [mirrors] }, seed.users.aOwner);
    expect(set.body.questions.map((q) => q.id)).toEqual([current]);
    const { body } = await callAs<Chapters>(seed.users.aOwner, `${base}/practice/chapters`);
    const names = body.chapters.map((c) => c.name);
    expect(names).toContain('Syllabus check');
    expect(names).not.toContain('Gone chapter');
  });

  it('limits how many sets a student starts in a day', async () => {
    const user = seed.users.both;
    const stmts = Array.from({ length: 30 }, () =>
      env.DB.prepare(
        `insert into practice_sessions (id, school_id, user_id, title, feedback, question_ids,
           question_count, status) values (?, ?, ?, 'x', 'end', '[]', 1, 'in_progress')`,
      ).bind(id(), school, user),
    );
    await env.DB.batch(stmts);
    const refused = await start({}, user);
    expect([refused.status, refused.body.error.code]).toEqual([429, 'practice_limit']);
  });
});

describe('syllabus exclusions', () => {
  it('lets staff leave topics and chapters out of practice and class tests', async () => {
    type Topics = z.infer<typeof SyllabusTopicsResponse>;
    const topics = await callAs<Topics>(teacher, `${base}/syllabus/chapters/${optics}/topics`);
    expect(topics.body.topics).toEqual([
      { topic: 'Lenses', questionCount: 5 },
      { topic: 'Mirrors', questionCount: 5 },
    ]);

    type Excluded = z.infer<typeof ExclusionResponse> & ErrorJson;
    const lenses = await callAs<Excluded>(teacher, `${base}/syllabus/exclusions`, {
      method: 'POST',
      body: { classId: null, chapterId: optics, topic: 'Lenses' },
    });
    expect(lenses.status).toBe(201);
    // Twice is the same exclusion.
    const twice = await callAs<Excluded>(teacher, `${base}/syllabus/exclusions`, {
      method: 'POST',
      body: { classId: null, chapterId: optics, topic: 'Lenses' },
    });
    expect(twice.body.exclusion.id).toBe(lenses.body.exclusion.id);

    const test = await callAs<{ test: { questions: { topicTag: string }[] } }>(
      teacher,
      `${base}/tests`,
      { method: 'POST', body: { name: 'No lenses', chapters: [{ chapterId: optics, count: 10 }] } },
    );
    expect(test.body.test.questions).toHaveLength(5);
    expect(test.body.test.questions.every((q) => q.topicTag === 'Mirrors')).toBe(true);

    // A whole chapter, for the school: gone from practice.
    const whole = await callAs<Excluded>(teacher, `${base}/syllabus/exclusions`, {
      method: 'POST',
      body: { classId: null, chapterId: waves, topic: null },
    });
    const chapters = await callAs<Chapters>(student, `${base}/practice/chapters`);
    expect(chapters.body.chapters.map((c) => c.name)).not.toContain('Waves');
    const none = await start({ chapterIds: [waves] });
    expect([none.status, none.body.error.code]).toEqual([409, 'no_questions']);

    // Including it again brings it back.
    const removed = await callAs(
      teacher,
      `${base}/syllabus/exclusions/${whole.body.exclusion.id}`,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(200);
    const list = await callAs<{ exclusions: unknown[] }>(teacher, `${base}/syllabus/exclusions`);
    expect(list.body.exclusions).toHaveLength(1);

    // Students cannot manage the syllabus; other schools cannot see it.
    expect((await callAs(student, `${base}/syllabus/exclusions`)).status).toBe(403);
    const outsider = await callAs(seed.users.bTeacher, `${base}/syllabus/exclusions`, {
      method: 'POST',
      body: { classId: null, chapterId: optics, topic: null },
    });
    expect(outsider.status).toBe(404);
  });
});

describe('report card', () => {
  it('shows practice and a teacher’s note for parents', async () => {
    const added = await callAs<{ student: { id: string } }>(teacher, `${base}/students`, {
      method: 'POST',
      body: { name: 'Asha', rollNumber: null, email: null, phone: null, classId: null },
    });
    const studentId = added.body.student.id;
    await env.DB.prepare('update school_students set user_id = ? where id = ?')
      .bind(student, studentId)
      .run();
    const path = `${base}/reports/students/${studentId}`;
    const saved = await callAs<{ note: { body: string } }>(teacher, `${path}/note`, {
      method: 'PATCH',
      body: { body: 'Revise ray optics.' },
    });
    expect(saved.body.note.body).toBe('Revise ray optics.');

    type Report = z.infer<typeof StudentReportResponse>;
    const report = await callAs<Report>(teacher, path);
    expect(report.body.note).toMatchObject({ body: 'Revise ray optics.', updatedBy: 'aTeacher' });
    expect(report.body.practice).toMatchObject({ sets: 1, questions: 5, correct: 1, wrong: 1 });

    expect(
      (await callAs(student, `${path}/note`, { method: 'PATCH', body: { body: 'x' } })).status,
    ).toBe(403);
    const outsider = await callAs(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolA}/reports/students/${studentId}/note`,
      { method: 'PATCH', body: { body: 'x' } },
    );
    expect(outsider.status).toBe(404);
    const cleared = await callAs<{ note: null }>(teacher, `${path}/note`, {
      method: 'PATCH',
      body: { body: '' },
    });
    expect(cleared.body.note).toBeNull();
  });
});
