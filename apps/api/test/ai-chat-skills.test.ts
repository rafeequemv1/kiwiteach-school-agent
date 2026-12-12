import { env } from 'cloudflare:workers';
import type { ApprovalCard, ChatEvent } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { usesTools } from '../src/ai/intent';
import { buildTurns, PROMPT_VERSION } from '../src/ai/prompt';
import { parseDay } from '../src/ai/tools/schedule';
import { call, callAs, type ErrorJson, seed, sessionFor } from './support';

/**
 * The old School Agent's flash cards, lesson plan, descriptive paper and
 * calendar skills (decision 0019), with the fake model.
 */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const base = `/api/schools/${school}/chats`;
const id = () => crypto.randomUUID();
const testA = id();
const testB = id();

beforeAll(async () => {
  await env.DB.batch([
    env.DB.prepare(
      'update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?',
    ).bind(school),
    env.DB.prepare(
      `insert into class_tests (id, school_id, created_by, name, status) values (?, ?, ?, 'Atoms unit test', 'ready')`,
    ).bind(testA, school, teacher),
    env.DB.prepare(
      `insert into class_tests (id, school_id, created_by, name, status) values (?, ?, ?, 'Other school test', 'ready')`,
    ).bind(testB, seed.schoolB, seed.users.bTeacher),
  ]);
});

async function ask(question: string, format?: string, chatId = id()) {
  const res = await call(`${base}/${chatId}/ask`, {
    method: 'POST',
    body: { question, ...(format && { format }) },
    session: await sessionFor(teacher),
  });
  const text = await res.text();
  const events = text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatEvent);
  return { chatId, status: res.status, events };
}

const textOf = (events: ChatEvent[]) =>
  events.map((e) => (e.type === 'delta' ? e.text : '')).join('');
const stepsOf = (events: ChatEvent[]) =>
  events.flatMap((e) => (e.type === 'step' && !e.running ? [e.step] : []));
const cardOf = (events: ChatEvent[]) =>
  events.find((e): e is Extract<ChatEvent, { type: 'approval' }> => e.type === 'approval')
    ?.approval as ApprovalCard;
const approve = (chatId: string, token: string, userId = teacher) =>
  callAs<ErrorJson & { result: Record<string, unknown> }>(
    userId,
    `/api/schools/${school}/chats/${chatId}/approve`,
    { method: 'POST', body: { token } },
  );

describe('ai chat skills', () => {
  it('asks for flash cards, a lesson plan and a descriptive paper as drawn blocks', async () => {
    for (const [format, fence] of [
      ['flashcards', '```flashcards\n# Atoms: flash cards\nQ: What is an atom?'],
      ['lessonplan', '```lessonplan\n# Structure of the atom'],
      ['descriptive', '```descriptive\n# Structure of the atom: unit test'],
    ] as const) {
      // "class test" would call tools in an ordinary answer: a drawn format never does.
      const r = await ask('Revision for the class test on atoms', format);
      expect(r.status, format).toBe(200);
      expect(textOf(r.events), format).toContain(fence);
      expect(stepsOf(r.events), format).toEqual([]);
    }
    const usage = await env.DB.prepare(
      `select prompt_version v from ai_usage where school_id = ? order by id desc limit 1`,
    )
      .bind(school)
      .first<{ v: string }>();
    expect(usage?.v).toBe(PROMPT_VERSION);
  });

  it('refuses an unknown format', async () => {
    const r = await call(`${base}/${id()}/ask`, {
      method: 'POST',
      body: { question: 'Hi', format: 'poster' },
      session: await sessionFor(teacher),
    });
    expect(r.status).toBe(400);
  });

  it('reads the calendar in the calendar skill, with scheduled class tests', async () => {
    await env.DB.prepare(
      `update class_tests set scheduled_on = date('now', '+2 days'), status = 'scheduled' where id = ?`,
    )
      .bind(testA)
      .run();
    const r = await ask('What is on this week?', 'calendar');
    const steps = stepsOf(r.events);
    expect(steps.map((s) => [s.name, s.ok])).toEqual([['exam_calendar', true]]);
    expect(steps[0]?.count).toBeGreaterThanOrEqual(1);
  });

  it('schedules a class test only after approval, once, and only in the school', async () => {
    const r = await ask('Please schedule the atoms test');
    expect(stepsOf(r.events).map((s) => s.name)).toEqual([
      'list_class_tests',
      'schedule_class_test',
    ]);
    const card = cardOf(r.events);
    expect(card).toMatchObject({
      tool: 'schedule_class_test',
      name: 'Atoms unit test',
      scheduledOn: '2030-01-07',
    });
    const before = await env.DB.prepare('select scheduled_on d from class_tests where id = ?')
      .bind(testA)
      .first<{ d: string | null }>();
    expect(before?.d).not.toBe('2030-01-07');

    const outsider = await approve(r.chatId, card.token, seed.users.bTeacher);
    expect(outsider.status).toBe(404);
    const student = await approve(r.chatId, card.token, seed.users.aStudent);
    expect(student.status).toBe(403);
    const colleague = await approve(r.chatId, card.token, seed.users.both);
    expect(colleague.body.error.code).toBe('approval_invalid');

    const ok = await approve(r.chatId, card.token);
    expect(ok.status).toBe(200);
    expect(ok.body.result).toEqual({
      kind: 'scheduled_test',
      testId: testA,
      name: 'Atoms unit test',
      scheduledOn: '2030-01-07',
    });
    const row = await env.DB.prepare(
      'select scheduled_on d, status s from class_tests where id = ?',
    )
      .bind(testA)
      .first<{ d: string; s: string }>();
    expect(row).toEqual({ d: '2030-01-07', s: 'scheduled' });
    expect((await approve(r.chatId, card.token)).status).toBe(409);
    const audit = await env.DB.prepare(
      `select target from audit_log where action = 'ai.tool.schedule_class_test' and meta like '%approved%'`,
    ).first<{ target: string }>();
    expect(audit?.target).toBe(testA);
  });

  it("will not schedule another school's test or a day that has passed", async () => {
    const other = await ask(
      `Put it on the calendar [[tool:schedule_class_test {"testId":"${testB}","date":"2030-01-07"}]]`,
    );
    expect(stepsOf(other.events).map((s) => s.ok)).toEqual([false]);
    expect(cardOf(other.events)).toBeUndefined();
    const past = await ask(
      `Put it on the calendar [[tool:schedule_class_test {"testId":"${testA}","date":"2020-01-01"}]]`,
    );
    expect(stepsOf(past.events).map((s) => s.ok)).toEqual([false]);
    const untouched = await env.DB.prepare('select scheduled_on d from class_tests where id = ?')
      .bind(testB)
      .first<{ d: string | null }>();
    expect(untouched?.d).toBeNull();
  });
});

describe('skill routing and prompts', () => {
  it('sends the calendar through the tools and drawn formats never', () => {
    expect(usesTools('this week', 'calendar')).toBe(true);
    expect(usesTools('Flash cards for the class test', 'flashcards')).toBe(false);
    expect(usesTools('Show my class tests')).toBe(true);
    expect(usesTools('Explain osmosis')).toBe(false);
    // A short follow-up to a paper request stays with the agent; a new topic does not.
    expect(usesTools('biology, any', 'answer', 'Make a NEET paper')).toBe(true);
    expect(usesTools('Explain osmosis', 'answer', 'Explain diffusion')).toBe(false);
    expect(usesTools('slides please', 'slides', 'Make a NEET paper')).toBe(false);
  });

  it('asks for each block in its own format', () => {
    const system = (format: Parameters<typeof buildTurns>[4]) =>
      buildTurns([], 'q', null, undefined, format)[0]?.content ?? '';
    expect(system('flashcards')).toContain('language "flashcards"');
    expect(system('lessonplan')).toContain('## Activities');
    expect(system('descriptive')).toContain('1. [2] <question>');
    expect(system('calendar')).toContain('schedule_class_test');
  });

  it('reads days in Indian time', () => {
    const at = Date.parse('2026-12-11T20:00:00Z') / 1000; // 12 Dec, 01:30 IST
    expect(parseDay('today', at)).toBe('2026-12-12');
    expect(parseDay('tomorrow', at)).toBe('2026-12-13');
    expect(parseDay('2026-12-18', at)).toBe('2026-12-18');
    expect(parseDay('2026-12-18 10:00', at)).toBe('2026-12-18');
    expect(parseDay('2026-12-18T23:00:00Z', at)).toBe('2026-12-19');
    expect(parseDay('2026-02-30', at)).toBeNull();
    expect(parseDay('Friday', at)).toBeNull();
  });
});
