import { createExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { ChatEvent, ToolStep } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { buildRequest, callAs, seed, sessionFor } from './support';

/** The agent's analytics tools: real rows from the school, plotted by make_chart. */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const id = () => crypto.randomUUID();
let classA = '';
let classB = '';
let studentId = '';
const examB = id();

async function exam(schoolId: string, examId: string, name: string, classId: string, ago: number) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare(
      `insert into online_exams (id, school_id, created_by, name, school_name, code, opens_at, closes_at,
         duration_minutes, marks_correct, marks_wrong, shuffle, results, question_count)
       values (?, ?, ?, ?, 'S', ?, ?, ?, 30, 1, 0, 0, 'on_submit', 10)`,
    ).bind(examId, schoolId, teacher, name, examId.slice(0, 10), now - ago, now - ago + 3600),
    env.DB.prepare('insert into exam_classes (exam_id, class_id, school_id) values (?, ?, ?)').bind(
      examId,
      classId,
      schoolId,
    ),
  ]);
}

async function attempt(schoolId: string, examId: string, userId: string, score: number) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `insert into exam_attempts (exam_id, user_id, attempt_no, school_id, student_name, status, started_at, deadline, submitted_at, score, breakdown)
     values (?, ?, 1, ?, 'S', 'submitted', ?, ?, ?, ?, ?)`,
  )
    .bind(
      examId,
      userId,
      schoolId,
      now - 7000,
      now - 3600,
      now - 3600,
      score,
      JSON.stringify({ Physics: { correct: score, wrong: 10 - score, unattempted: 0 } }),
    )
    .run();
}

beforeAll(async () => {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?')
    .bind(school)
    .run();
  const a = await callAs<{ class: { id: string } }>(teacher, `/api/schools/${school}/classes`, {
    method: 'POST',
    body: { name: '9 A' },
  });
  classA = a.body.class.id;
  const b = await callAs<{ class: { id: string } }>(
    seed.users.bTeacher,
    `/api/schools/${seed.schoolB}/classes`,
    { method: 'POST', body: { name: 'Beta 9' } },
  );
  classB = b.body.class.id;
  studentId = id();
  await env.DB.batch([
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, roll_number, user_id) values (?, ?, ?, 'Ravi', '1', ?)`,
    ).bind(studentId, school, classA, seed.users.aStudent),
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, roll_number) values (?, ?, ?, 'Absent', '2')`,
    ).bind(id(), school, classA),
    env.DB.prepare(
      `insert into school_students (id, school_id, class_id, name, roll_number, user_id) values (?, ?, ?, 'Beta kid', '1', ?)`,
    ).bind(id(), seed.schoolB, classB, seed.users.bStudent),
  ]);
  for (let i = 0; i < 6; i++) {
    const e = id();
    await exam(school, e, `Test ${i + 1}`, classA, 86_400 * (10 - i));
    await attempt(school, e, seed.users.aStudent, 4 + i);
  }
  await exam(seed.schoolB, examB, 'Beta secret exam', classB, 86_400);
  await attempt(seed.schoolB, examB, seed.users.bStudent, 9);
});

const unlimited: RateLimit = { limit: async () => ({ success: true }) };

async function ask(question: string, userId = teacher) {
  // Many asks in a row: the per-user AI limit (10 a minute) is not under test here.
  // Many asks in a row: the per-user AI limit (10 a minute) is not under test here.
  const res = await app.fetch(
    buildRequest(`/api/schools/${school}/chats/${id()}/ask`, {
      method: 'POST',
      body: { question },
      session: await sessionFor(userId),
    }),
    { ...env, AI_LIMITER: unlimited },
    createExecutionContext(),
  );
  const text = await res.text();
  const events = res.headers.get('content-type')?.includes('ndjson')
    ? text
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as ChatEvent)
    : [];
  return { status: res.status, events, text };
}

const steps = (events: ChatEvent[]): ToolStep[] =>
  events.flatMap((e) => (e.type === 'step' && !e.running ? [e.step] : []));
const charts = (events: ChatEvent[]) =>
  events.flatMap((e) => (e.type === 'chart' ? [e.chart] : []));
const tool = (name: string, args: Record<string, unknown> = {}) =>
  `Show stats [[tool:${name} ${JSON.stringify(args)}]]`;

describe('analytics tools', () => {
  it('"plot class averages for the last 5 tests" calls class_averages, then draws the chart', async () => {
    const r = await ask('Plot class averages for the last 5 tests');
    expect(steps(r.events).map((s) => [s.name, s.ok])).toEqual([
      ['class_averages', true],
      ['make_chart', true],
    ]);
    const [chart] = charts(r.events);
    expect(chart).toMatchObject({ type: 'bar', title: 'Class averages, last 5 tests', unit: '%' });
    // Ravi's last five tests: 5..9 out of 10 = 70%.
    expect(chart?.labels).toContain('9 A');
    expect(chart?.series[0]?.data[chart.labels.indexOf('9 A')]).toBe(70);
  });

  it('covers results over time, students, subjects, distributions, the bank and attendance', async () => {
    const cases: [string, Record<string, unknown>][] = [
      ['exam_results_over_time', { limit: 3 }],
      ['exam_results_over_time', { classId: classA }],
      ['student_performance', { classId: classA }],
      ['student_performance', { studentId }],
      ['subject_accuracy', {}],
      ['score_distribution', { classId: classA }],
      ['question_bank_stats', { by: 'difficulty' }],
      ['exam_participation', { classId: classA, limit: 6 }],
    ];
    for (const [name, args] of cases) {
      const r = await ask(`${tool(name, args)} [[tool:make_chart {"dataset":"$dataset"}]]`);
      const s = steps(r.events);
      expect(s[0], name).toMatchObject({ name, ok: true });
      if (name !== 'question_bank_stats') {
        expect(s[1], name).toMatchObject({ name: 'make_chart', ok: true });
        expect(charts(r.events)).toHaveLength(1);
      }
    }
    const over = await ask(
      `${tool('exam_participation', { classId: classA, limit: 6 })} [[tool:make_chart {"dataset":"$dataset"}]]`,
    );
    expect(charts(over.events)[0]?.series.map((x) => x.data.at(-1))).toEqual([1, 1]);
  });

  it('never reads another school', async () => {
    const all = await ask(
      `${tool('exam_results_over_time', { limit: 30 })} [[tool:make_chart {"dataset":"$dataset"}]]`,
    );
    expect(charts(all.events)[0]?.labels).not.toContain('Beta secret exam');
    expect(all.text).not.toContain('Beta secret exam');
    for (const [name, args] of [
      ['exam_results_over_time', { classId: classB }],
      ['student_performance', { classId: classB }],
      ['score_distribution', { examId: examB }],
      ['exam_participation', { classId: classB }],
    ] as const) {
      const r = await ask(tool(name, args));
      expect(r.text, name).not.toContain('Beta');
      const s = steps(r.events)[0];
      if (s?.ok) expect(s.count ?? 0, name).toBe(0);
    }
  });

  it('limits AI usage to school admins, and the chat to staff', async () => {
    const teacherTry = await ask(tool('ai_usage_stats', { by: 'day' }));
    // Not offered to a teacher at all (they lack audit.read), so never run.
    expect(steps(teacherTry.events).some((s) => s.name === 'ai_usage_stats' && s.ok)).toBe(false);
    const owner = await ask(
      `${tool('ai_usage_stats', { by: 'person' })} [[tool:make_chart {"dataset":"$dataset"}]]`,
      seed.users.aOwner,
    );
    expect(steps(owner.events)[0]).toMatchObject({ name: 'ai_usage_stats', ok: true });
    expect(charts(owner.events)[0]?.series[0]?.data.length).toBeGreaterThan(0);
    // Students have no AI chat at all, so no analytics.
    expect(
      (await ask(tool('student_performance', { studentId }), seed.users.aStudent)).status,
    ).toBe(403);
  });

  it('refuses to chart a dataset that was never read', async () => {
    const r = await ask('Chart it [[tool:make_chart {"dataset":"d7"}]]');
    expect(steps(r.events)[0]).toMatchObject({ name: 'make_chart', ok: false });
    expect(charts(r.events)).toEqual([]);
  });
});
