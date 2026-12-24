import { env } from 'cloudflare:workers';
import { WRITE_TOOLS } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { FIXED_RULES } from '../src/ai/prompt';
import { TOOL_SPECS } from '../src/ai/tools';
import { approve, ask, proposeOnly, row } from './ai-agent-actions-support';
import { callAs, seed } from './support';

/**
 * The agent's tools for what a teacher does in the app: edit, delete and
 * (un)schedule class tests; move, cancel and release online exams; read one
 * exam's results; create classes and add students; study materials; reports.
 * Each write proposes a card and changes nothing until approved.
 */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const id = () => crypto.randomUUID();
const now = () => Math.floor(Date.now() / 1000);
const kb = id();
const privateKb = id();
const chapter = id();
const privateChapter = id();
const questions = Array.from({ length: 8 }, () => id());
const upcoming = id();
const closed = id();
const examB = id();
const priya = id();
const betaKid = id();
let classA = '';
let classB = '';
let testB = '';

async function newTest(name: string, count = 4) {
  const made = await callAs<{ test: { id: string } }>(teacher, `/api/schools/${school}/tests`, {
    method: 'POST',
    body: { name, chapters: [{ chapterId: chapter, count }] },
  });
  return made.body.test.id;
}

function examRow(examId: string, schoolId: string, name: string, opensAt: number) {
  return env.DB.prepare(
    `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at, closes_at,
       duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
     values (?, ?, ?, ?, 'S', ?, ?, ?, 30, 4, 1, 0, 'on_submit', 10)`,
  ).bind(examId, schoolId, teacher, name, examId.slice(0, 10), opensAt, opensAt + 3600);
}

beforeAll(async () => {
  const at = now();
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 90000000 where school_id in (?, ?)',
    ).bind(school, seed.schoolB),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Open', '2026', 1), (?, 'Beta only', '2026', 0)`,
    ).bind(kb, privateKb),
    env.DB.prepare('insert into question_bank_grants (school_id, kb_id) values (?, ?)').bind(
      seed.schoolB,
      privateKb,
    ),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, name, subject_name, class_name, created_at)
       values (?, 's', 'c', ?, 'Optics', 'Physics', 'Class 12', '2026'), (?, 's', 'c', ?, 'Secret', 'Physics', 'Class 12', '2026')`,
    ).bind(chapter, kb, privateChapter, privateKb),
    ...questions.map((q, i) =>
      env.DB.prepare(
        `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, difficulty,
           created_at, source, option_image_urls, visual_type, sample_key, student_batch,
           figure_high_density, concept_index, stem_image_urls, figure_layout, tags)
         values (?, ?, ?, '["a","b","c","d"]', 0, ?, '2026', 'test', '{}', 'none', 0.5,
           'regular', 0, 1, '{}', 'auto', '[]')`,
      ).bind(q, chapter, `Lens question ${i + 1}`, i % 2 ? 'Hard' : 'Easy'),
    ),
    env.DB.prepare(
      `insert into study_materials (id, kb_id, chapter_id, kind, title, body) values (?, ?, ?, 'note', 'Lens notes', 'Notes'), (?, ?, ?, 'note', 'Secret notes', 'Notes')`,
    ).bind(id(), kb, chapter, id(), privateKb, privateChapter),
  ]);
  classA = (
    await callAs<{ class: { id: string } }>(teacher, `/api/schools/${school}/classes`, {
      method: 'POST',
      body: { name: '9A' },
    })
  ).body.class.id;
  classB = (
    await callAs<{ class: { id: string } }>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/classes`,
      { method: 'POST', body: { name: 'Beta 9' } },
    )
  ).body.class.id;
  testB = (
    await callAs<{ test: { id: string } }>(
      seed.users.bTeacher,
      `/api/schools/${seed.schoolB}/tests`,
      {
        method: 'POST',
        body: { name: 'Beta paper', chapters: [{ chapterId: chapter, count: 2 }] },
      },
    )
  ).body.test.id;
  await env.DB.batch([
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, roll_number) values (?, ?, null, 'Priya', '7'), (?, ?, ?, 'Beta kid', '1')`,
    ).bind(priya, school, betaKid, seed.schoolB, classB),
    examRow(upcoming, school, 'Next week exam', at + 7 * 86_400),
    examRow(closed, school, 'Yesterday exam', at - 86_400),
    examRow(examB, seed.schoolB, 'Beta exam', at - 86_400),
    env.DB.prepare(
      `insert into exam_attempts (exam_id, user_id, attempt_no, school_id, student_name, status, started_at, deadline, submitted_at, score, correct_count, wrong_count, unattempted_count)
       values (?, ?, 1, ?, 'Ravi', 'submitted', ?, ?, ?, 28, 7, 0, 3)`,
    ).bind(closed, seed.users.aStudent, school, at - 86_000, at - 84_000, at - 85_000),
  ]);
});

describe('agent action tools', () => {
  it('lists every write tool in the approval rule, and offers each tool to the model', () => {
    for (const tool of WRITE_TOOLS) {
      if (tool !== 'mcp_call') expect(FIXED_RULES.agent, tool).toContain(tool);
    }
    const offered = TOOL_SPECS.map((t) => t.name);
    for (const name of [
      'get_online_exam',
      'exam_results',
      'list_study_materials',
      'add_students',
    ]) {
      expect(offered).toContain(name);
    }
  });

  it('reads one exam and its results, and never another school’s', async () => {
    const r = await ask([
      ['get_online_exam', { examId: closed }],
      ['exam_results', { examId: closed }],
      ['exam_results', {}],
      ['get_online_exam', { examId: examB }],
      ['exam_results', { examId: examB }],
    ]);
    expect(r.steps.map((s) => [s.name, s.ok, s.count, s.detail])).toEqual([
      ['get_online_exam', true, 1, 'Yesterday exam'],
      ['exam_results', true, 1, 'Yesterday exam'],
      // No exam id: the latest exam that has opened.
      ['exam_results', true, 1, 'Yesterday exam'],
      ['get_online_exam', false, null, null],
      ['exam_results', false, null, null],
    ]);
  });

  it('lists a chapter’s study materials only from the school’s own collections', async () => {
    const r = await ask([
      ['list_study_materials', { chapterId: chapter }],
      ['list_study_materials', { chapterId: privateChapter }],
    ]);
    expect(r.steps.map((s) => [s.ok, s.count, s.detail])).toEqual([
      [true, 1, 'Optics'],
      [false, null, null],
    ]);
  });

  it('creates a class after approval, and refuses a name that exists', async () => {
    const r = await proposeOnly(['create_class', { name: '7B' }]);
    expect(r.card).toMatchObject({ tool: 'create_class', name: '7B', classes: ['7B'] });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    expect(await row(`select id from school_classes where name = '7B'`)).toBeNull();
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ kind: 'change', tool: 'create_class', name: '7B' });
    const made = await row<{ id: string }>(
      `select id from school_classes where school_id = ? and name = '7B'`,
      school,
    );
    expect(made?.id).toBe((ok.body.result as { id: string }).id);
    const again = await ask([['create_class', { name: '7B' }]]);
    expect(again.steps[0]).toMatchObject({ name: 'create_class', ok: false });
  });

  it('adds new students and moves roster students into a class, in this school only', async () => {
    const r = await proposeOnly([
      'add_students',
      { classId: classA, students: [{ name: 'Ravi', rollNumber: 21 }], studentIds: [priya] },
    ]);
    expect(r.card.change).toMatchObject({ added: ['Ravi (21)'], moved: ['Priya'] });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    expect(await row(`select id from school_students where name = 'Ravi'`)).toBeNull();
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ kind: 'change', name: '9A', count: 2, id: classA });
    const rows = await env.DB.prepare(
      `select name, class_id from school_students where school_id = ? and class_id = ? order by name`,
    )
      .bind(school, classA)
      .all<{ name: string }>();
    expect(rows.results.map((s) => s.name)).toEqual(['Priya', 'Ravi']);
    const other = await ask([
      ['add_students', { classId: classB, students: [{ name: 'Sneak' }] }],
      ['add_students', { classId: classA, studentIds: [betaKid] }],
    ]);
    expect(other.steps.map((s) => s.ok)).toEqual([false, false]);
    expect(other.card).toBeUndefined();
  });

  it('edits a class test: rename, remove, add and re-pick by mix', async () => {
    const testId = await newTest('Draft paper');
    const r = await proposeOnly([
      'edit_class_test',
      { testId, name: 'Unit Test 1', remove: [1], add: [{ chapterId: chapter, count: 2 }] },
    ]);
    expect(r.card).toMatchObject({
      tool: 'edit_class_test',
      name: 'Draft paper',
      chapters: [{ name: 'Optics', count: 2 }],
      change: { rename: 'Unit Test 1', remove: [1], replace: [] },
    });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    const before = await row<{ name: string }>('select name from class_tests where id = ?', testId);
    expect(before?.name).toBe('Draft paper');
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ name: 'Unit Test 1', count: 5, id: testId });

    const mix = await proposeOnly([
      'edit_class_test',
      { testId, mix: { easy: 100, medium: 0, hard: 0 }, replace: [2] },
    ]);
    const done = await approve(mix.chatId, mix.card.token);
    // Only four Easy questions are in the bank.
    expect(done.body.result).toMatchObject({ count: 4 });
    const hard = await row<{ n: number }>(
      `select count(*) n from class_test_questions t join test_bank_questions q on q.id = t.question_id
       where t.test_id = ? and q.difficulty = 'Hard'`,
      testId,
    );
    expect(hard?.n).toBe(0);

    const bad = await ask([
      ['edit_class_test', { testId, remove: [40] }],
      ['edit_class_test', { testId }],
      ['edit_class_test', { testId: testB, name: 'Mine now' }],
    ]);
    expect(bad.steps.map((s) => s.ok)).toEqual([false, false, false]);
  });

  it('deletes a class test after approval, never another school’s', async () => {
    const testId = await newTest('Old paper', 2);
    const r = await proposeOnly(['delete_class_test', { testId }]);
    expect(r.card).toMatchObject({ tool: 'delete_class_test', name: 'Old paper' });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    expect(await row('select id from class_tests where id = ?', testId)).not.toBeNull();
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ kind: 'change', tool: 'delete_class_test', id: null });
    expect(await row('select id from class_tests where id = ?', testId)).toBeNull();
    const audit = await row<{ target: string }>(
      `select target from audit_log where action = 'ai.tool.delete_class_test' and target is not null`,
    );
    expect(audit?.target).toBe(testId);
    const other = await ask([['delete_class_test', { testId: testB }]]);
    expect(other.steps[0]?.ok).toBe(false);
    expect(await row('select id from class_tests where id = ?', testB)).not.toBeNull();
  });

  it('reschedules and cancels a scheduled class test', async () => {
    const testId = await newTest('Friday paper', 2);
    await env.DB.prepare(
      `update class_tests set status = 'scheduled', scheduled_on = '2030-01-07' where id = ?`,
    )
      .bind(testId)
      .run();
    const move = await proposeOnly(['schedule_class_test', { testId, date: '2030-01-11' }]);
    expect(move.card).toMatchObject({
      scheduledOn: '2030-01-11',
      change: { fromDay: '2030-01-07' },
    });
    const r = await proposeOnly(['unschedule_class_test', { testId }]);
    expect(r.card).toMatchObject({ name: 'Friday paper', change: { fromDay: '2030-01-07' } });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ tool: 'unschedule_class_test', day: '2030-01-07' });
    const after = await row<{ status: string; scheduled_on: string | null }>(
      'select status, scheduled_on from class_tests where id = ?',
      testId,
    );
    expect(after).toEqual({ status: 'ready', scheduled_on: null });
    const again = await ask([
      ['unschedule_class_test', { testId }],
      ['unschedule_class_test', { testId: testB }],
    ]);
    expect(again.steps.map((s) => s.ok)).toEqual([false, false]);
  });

  it('moves an exam that has not opened, and refuses one that has', async () => {
    const r = await proposeOnly([
      'reschedule_online_exam',
      { examId: upcoming, opensAt: '2030-02-01 10:00' },
    ]);
    const opens = Date.parse('2030-02-01T10:00:00+05:30') / 1000;
    expect(r.card).toMatchObject({ name: 'Next week exam', opensAt: opens, durationMinutes: 30 });
    expect(r.card.closesAt).toBe(opens + 30 * 60 + 30 * 60);
    expect([r.outsider, r.student]).toEqual([404, 403]);
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ tool: 'reschedule_online_exam', at: opens });
    const moved = await row<{ opens_at: number }>(
      'select opens_at from online_exams where id = ?',
      upcoming,
    );
    expect(moved?.opens_at).toBe(opens);
    const bad = await ask([
      ['reschedule_online_exam', { examId: closed, opensAt: '2030-02-01 10:00' }],
      ['reschedule_online_exam', { examId: examB, opensAt: '2030-02-01 10:00' }],
    ]);
    expect(bad.steps.map((s) => s.ok)).toEqual([false, false]);
  });

  it('releases or holds results after approval', async () => {
    const r = await proposeOnly(['set_exam_results', { examId: closed, results: 'after_close' }]);
    expect(r.card).toMatchObject({ name: 'Yesterday exam', change: { results: 'after_close' } });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ tool: 'set_exam_results', day: 'after_close' });
    const exam = await row<{ results: string }>(
      'select results from online_exams where id = ?',
      closed,
    );
    expect(exam?.results).toBe('after_close');
    const other = await ask([['set_exam_results', { examId: examB, results: 'after_close' }]]);
    expect(other.steps[0]?.ok).toBe(false);
  });

  it('cancels an exam only for school admins, after approval', async () => {
    const extra = id();
    await examRow(extra, school, 'Cancel me', now() + 86_400).run();
    // A teacher may not cancel, so the tool is never offered to them.
    const asTeacher = await ask([['cancel_online_exam', { examId: extra }]]);
    expect(asTeacher.steps.some((s) => s.name === 'cancel_online_exam' && s.ok)).toBe(false);
    expect(asTeacher.card).toBeUndefined();
    const r = await proposeOnly(['cancel_online_exam', { examId: extra }], seed.users.aOwner);
    expect(r.card).toMatchObject({ tool: 'cancel_online_exam', name: 'Cancel me' });
    expect([r.outsider, r.student]).toEqual([404, 403]);
    // The card is the owner's: a teacher cannot approve it.
    expect((await approve(r.chatId, r.card.token)).status).toBe(400);
    const ok = await approve(r.chatId, r.card.token, seed.users.aOwner);
    expect(ok.body.result).toMatchObject({ tool: 'cancel_online_exam', name: 'Cancel me' });
    expect(await row('select id from online_exams where id = ?', extra)).toBeNull();
    const other = await ask([['cancel_online_exam', { examId: examB }]], seed.users.aOwner);
    expect(other.steps[0]?.ok).toBe(false);
  });

  it('flags a question by its number in a test, after approval', async () => {
    const testId = await newTest('Report paper', 2);
    const r = await proposeOnly([
      'report_question',
      { testId, number: 2, reason: 'out_of_syllabus' },
    ]);
    expect(r.card.change).toMatchObject({ reason: 'out_of_syllabus' });
    expect(r.card.change?.question).toMatch(/^Lens question/);
    expect([r.outsider, r.student]).toEqual([404, 403]);
    const flags = 'select reason from question_user_flags where user_id = ?';
    expect(await row(flags, seed.users.aTeacher)).toBeNull();
    const ok = await approve(r.chatId, r.card.token);
    expect(ok.body.result).toMatchObject({ tool: 'report_question', day: 'out_of_syllabus' });
    expect(await row(flags, seed.users.aTeacher)).toEqual({ reason: 'out_of_syllabus' });
    const other = await ask([
      ['report_question', { testId: testB, number: 1, reason: 'wrong_figure' }],
    ]);
    expect(other.steps[0]?.ok).toBe(false);
  });

  it('gives students no chat, so no tools', async () => {
    const r = await ask([['create_class', { name: 'Nope' }]], seed.users.aStudent);
    expect(r.status).toBe(403);
  });
});
