import { env } from 'cloudflare:workers';
import type {
  AssignedExamsResponse,
  ClassReportResponse,
  ClassResponse,
  ExamResultsResponse,
  StudentReportResponse,
  StudentResponse,
  StudentsResponse,
} from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, type ErrorJson, onPlan, seed } from './support';

// Seats and features beyond the default plan (billing/limits.ts).
beforeAll(async () => {
  await onPlan(seed.schoolA);
  await onPlan(seed.schoolB);
});

type OneClass = z.infer<typeof ClassResponse> & ErrorJson;
type One = z.infer<typeof StudentResponse> & ErrorJson;
type Roster = z.infer<typeof StudentsResponse> & ErrorJson;

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
// The outsider has an account but belongs to no school yet.
const learner = seed.users.outsider;
const base = `/api/schools/${school}`;
const id = () => crypto.randomUUID();
const kb = id();
const chapter = id();
const questions = Array.from({ length: 3 }, () => id());

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, created_at)
       values (?, 's', 'c', ?, 'Motion', 'Physics', '2026')`,
    ).bind(chapter, kb),
    ...questions.map((q) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, 'Q', '["a","b","c","d"]', 2, 'Easy', '2026', 'test', '{}', 'none', 0.5, 'regular',
           0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter),
    ),
  ]);
});

describe('classes and roster', () => {
  it('creates, renames and lists classes; names are unique per school', async () => {
    const made = await callAs<OneClass>(teacher, `${base}/classes`, {
      method: 'POST',
      body: { name: '11 B' },
    });
    expect(made.status).toBe(201);
    expect(made.body.class.joinCode).toMatch(/^[A-Z2-9]{10}$/);
    const dup = await callAs<ErrorJson>(teacher, `${base}/classes`, {
      method: 'POST',
      body: { name: '11 B' },
    });
    expect(dup.body.error.code).toBe('class_name_taken');
    const renamed = await callAs<OneClass>(teacher, `${base}/classes/${made.body.class.id}`, {
      method: 'PATCH',
      body: { name: '11 C' },
    });
    expect(renamed.body.class.name).toBe('11 C');
    const fresh = await callAs<OneClass>(teacher, `${base}/classes/${made.body.class.id}/code`, {
      method: 'POST',
    });
    expect(fresh.body.class.joinCode).not.toBe(made.body.class.joinCode);
    // Other schools' staff and students cannot see them.
    expect((await callAs(seed.users.bTeacher, `${base}/classes`)).status).toBe(404);
    expect((await callAs(seed.users.aStudent, `${base}/classes`)).status).toBe(403);
    expect(
      (await callAs(teacher, `${base}/classes/${made.body.class.id}`, { method: 'DELETE' })).status,
    ).toBe(200);
  });

  it('adds, imports, finds, edits and removes students; roll numbers are unique', async () => {
    const klass = (
      await callAs<OneClass>(teacher, `${base}/classes`, { method: 'POST', body: { name: '9 A' } })
    ).body.class;
    const added = await callAs<One>(teacher, `${base}/students`, {
      method: 'POST',
      body: { name: 'Ravi', rollNumber: 'R1', email: 'Ravi@Example.test', classId: klass.id },
    });
    expect(added.status).toBe(201);
    expect(added.body.student).toMatchObject({ email: 'ravi@example.test', joined: false });
    const clash = await callAs<ErrorJson>(teacher, `${base}/students`, {
      method: 'POST',
      body: { name: 'Other', rollNumber: 'R1' },
    });
    expect(clash.body.error.code).toBe('roll_taken');

    // 40 rows: more than one statement's worth, with two duplicate roll numbers.
    const rows = Array.from({ length: 40 }, (_, i) => ({
      name: `Pupil ${i}`,
      rollNumber: `P${i}`,
    }));
    rows.push({ name: 'Again', rollNumber: 'R1' }, { name: 'Twice', rollNumber: 'P3' });
    const imported = await callAs<{ added: number; skipped: { name: string }[] }>(
      teacher,
      `${base}/students/import`,
      { method: 'POST', body: { classId: klass.id, students: rows } },
    );
    expect(imported.body.added).toBe(40);
    expect(imported.body.skipped.map((s) => s.name)).toEqual(['Again', 'Twice']);

    const inClass = await callAs<Roster>(teacher, `${base}/students?classId=${klass.id}`);
    expect(inClass.body.students).toHaveLength(41);
    const found = await callAs<Roster>(teacher, `${base}/students?q=ravi`);
    expect(found.body.students.map((s) => s.name)).toEqual(['Ravi']);

    const edited = await callAs<One>(teacher, `${base}/students/${added.body.student.id}`, {
      method: 'PATCH',
      body: { name: 'Ravi K', rollNumber: 'R1', classId: null },
    });
    expect(edited.body.student).toMatchObject({ name: 'Ravi K', classId: null, email: null });
    expect(
      (await callAs(teacher, `${base}/students/${added.body.student.id}`, { method: 'DELETE' }))
        .status,
    ).toBe(200);
  });
});

describe('joining a class, assigned exams and reports', () => {
  it('links an account to the roster, shows set exams, and reports results by subject', async () => {
    const klass = (
      await callAs<OneClass>(teacher, `${base}/classes`, { method: 'POST', body: { name: '12 A' } })
    ).body.class;
    // A student added by the teacher, with no account yet.
    await callAs(teacher, `${base}/students`, {
      method: 'POST',
      body: { name: 'Meera', rollNumber: 'M1', classId: klass.id },
    });

    const lookup = await callAs<{ kind: string; className: string; schoolName: string }>(
      learner,
      `/api/codes/${klass.joinCode}`,
    );
    expect(lookup.body).toMatchObject({
      kind: 'class',
      className: '12 A',
      schoolName: 'Alpha School',
    });
    const joined = await callAs(learner, `/api/codes/${klass.joinCode}/join`, { method: 'POST' });
    expect(joined.status).toBe(200);
    await callAs(learner, `/api/codes/${klass.joinCode}/join`, { method: 'POST' });
    const me = await callAs<{ schools: { id: string; role: string }[] }>(learner, '/api/me');
    expect(me.body.schools).toEqual([expect.objectContaining({ id: school, role: 'student' })]);
    const roster = await callAs<Roster>(teacher, `${base}/students?classId=${klass.id}`);
    expect(roster.body.students.map((s) => [s.name, s.joined]).sort()).toEqual([
      ['Meera', false],
      ['outsider', true],
    ]);

    // An exam set for the class appears for the student without a code.
    const test = await callAs<{ test: { id: string } }>(teacher, `${base}/tests`, {
      method: 'POST',
      body: { name: 'Motion test', chapters: [{ chapterId: chapter, count: 3 }] },
    });
    const now = Math.floor(Date.now() / 1000);
    const { exam } = (
      await callAs<{ exam: { id: string; code: string; classIds: string[] } }>(
        teacher,
        `${base}/online-exams`,
        {
          method: 'POST',
          body: {
            testId: test.body.test.id,
            name: 'Motion online',
            opensAt: now - 60,
            closesAt: now + 3600,
            durationMinutes: 30,
            marksCorrect: 4,
            marksWrong: 1,
            shuffle: false,
            results: 'on_submit',
            classIds: [klass.id],
          },
        },
      )
    ).body;
    expect(exam.classIds).toEqual([klass.id]);
    const assigned = await callAs<z.infer<typeof AssignedExamsResponse>>(
      learner,
      '/api/assigned-exams',
    );
    expect(assigned.body.exams.map((e) => e.id)).toEqual([exam.id]);
    const before = await callAs<z.infer<typeof ExamResultsResponse>>(
      teacher,
      `${base}/online-exams/${exam.id}`,
    );
    expect(before.body.notStarted.map((n) => n.name).sort()).toEqual(['Meera', 'outsider']);

    // Take it: two right, one wrong.
    await callAs(learner, `/api/online-tests/${exam.code}/start`, { method: 'POST' });
    const [q1, q2, q3] = questions as [string, string, string];
    await callAs(learner, `/api/online-tests/attempts/${exam.id}/answers`, {
      method: 'POST',
      body: { answers: { [q1]: 2, [q2]: 2, [q3]: 0 } },
    });
    await callAs(learner, `/api/online-tests/attempts/${exam.id}/submit`, { method: 'POST' });
    expect(
      (await callAs<z.infer<typeof AssignedExamsResponse>>(learner, '/api/assigned-exams')).body
        .exams,
    ).toEqual([]);
    const after = await callAs<z.infer<typeof ExamResultsResponse>>(
      teacher,
      `${base}/online-exams/${exam.id}`,
    );
    expect(after.body.notStarted.map((n) => n.name)).toEqual(['Meera']);

    const report = await callAs<ClassReportResponse>(
      teacher,
      `${base}/reports/classes/${klass.id}`,
    );
    expect(report.body.exams.map((e) => e.id)).toEqual([exam.id]);
    const row = report.body.students.find((s) => s.name === 'outsider');
    expect(row?.scores).toEqual({ [exam.id]: 7 });
    const student = await callAs<StudentReportResponse>(
      teacher,
      `${base}/reports/students/${row?.id}`,
    );
    expect(student.body.className).toBe('12 A');
    expect(student.body.attempts).toMatchObject([
      {
        examId: exam.id,
        score: 7,
        subjects: { Physics: { correct: 2, wrong: 1, unattempted: 0 } },
      },
    ]);
    // Another school's staff cannot read it.
    expect((await callAs(seed.users.bTeacher, `${base}/reports/classes/${klass.id}`)).status).toBe(
      404,
    );
  });

  it('answers 404 for unknown codes', async () => {
    const res = await callAs<ErrorJson>(learner, '/api/codes/ABCDEFGHJK');
    expect([res.status, res.body.error.code]).toEqual([404, 'code_not_found']);
  });
});
