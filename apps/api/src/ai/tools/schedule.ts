import * as z from 'zod';
import { ApiError } from '../../errors';
import { now } from '../../exams/exam-info';
import { checkClasses } from '../../lib/class-test-checks';
import { findTest, scheduleClassTest } from '../../lib/class-test-schedule';
import { istDay, writeTool } from './types';
import { parseWhen } from './write';

/**
 * The old app's calendar skill: put a class test on a day of the calendar
 * (tests.schedule). Like the other write tools it only proposes; the change
 * runs when the teacher approves the card.
 */

/** A day from the model: "2026-12-18", "2026-12-18 10:00", "today" or "tomorrow" (Indian time). */
export function parseDay(text: string, at = now()): string | null {
  const s = text.trim().toLowerCase();
  if (s === 'today') return istDay(at);
  if (s === 'tomorrow') return istDay(at + 86_400);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const back = Date.parse(`${s}T00:00:00Z`);
    return Number.isNaN(back) || new Date(back).toISOString().slice(0, 10) !== s ? null : s;
  }
  // A time with it: the Indian day it falls on.
  const when = parseWhen(text, at);
  return when === null ? null : istDay(when);
}

const Day = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    const day = parseDay(v);
    if (day === null) {
      ctx.addIssue({ code: 'custom', message: 'use YYYY-MM-DD' });
      return z.NEVER;
    }
    return day;
  });

const ScheduleArgs = z.object({
  testId: z.uuid(),
  date: Day,
  classIds: z.array(z.uuid()).max(30).optional(),
});

export const scheduleClassTestTool = writeTool({
  name: 'schedule_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Puts a class test on the school calendar for a day ("YYYY-MM-DD", Indian calendar) and marks it scheduled; optionally sets the classes it is for. Also reschedules: a test already on the calendar moves to the new day. Get the test id from list_class_tests (or exam_calendar) and class ids from list_classes. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      date: { type: 'string', description: 'YYYY-MM-DD, or "today" / "tomorrow"' },
      classIds: { type: 'array', items: { type: 'string' } },
    },
    required: ['testId', 'date'],
  },
  args: ScheduleArgs,
  async propose({ db, schoolId }, args) {
    const test = await findTest(db, schoolId, args.testId);
    if (args.date < istDay(now())) {
      throw new ApiError(400, 'invalid_input', 'That day has already passed.');
    }
    const classIds = args.classIds && (await checkClasses(db, schoolId, args.classIds));
    const classes =
      classIds && classIds.length > 0
        ? await db.query
            .selectFrom('school_classes')
            .select('name')
            .where('school_id', '=', schoolId)
            .where('id', 'in', classIds)
            .orderBy('name')
            .execute()
        : [];
    return {
      args: { testId: args.testId, date: args.date, ...(classIds && { classIds }) },
      card: {
        name: test.name,
        chapters: [],
        mix: null,
        classes: classes.map((k) => k.name),
        opensAt: null,
        closesAt: null,
        durationMinutes: null,
        scheduledOn: args.date,
        change: {
          fromDay: test.scheduled_on && test.scheduled_on !== args.date ? test.scheduled_on : null,
        },
      },
    };
  },
  async execute({ db, schoolId }, args) {
    const done = await scheduleClassTest(db, schoolId, args.testId, args.date, args.classIds);
    return {
      kind: 'scheduled_test',
      testId: done.id,
      name: done.name,
      scheduledOn: done.scheduledOn,
    };
  },
});
