import { DIFFICULTIES } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { createExam } from '../../exams/create-exam';
import { now } from '../../exams/exam-info';
import { bank, loadTest } from '../../lib/class-test';
import { createClassTest, type TestPick } from '../../lib/create-test';
import { requireMcqTest } from '../../lib/written-test';
import { writeTool } from './types';

/**
 * Tools that change something. The model only proposes: the teacher sees an
 * approval card and the change runs when they press Approve (approvals.ts).
 */

export const Mix = z.object({
  easy: z.coerce.number().min(0).max(100),
  medium: z.coerce.number().min(0).max(100),
  hard: z.coerce.number().min(0).max(100),
});

const CreateArgs = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  chapters: z
    .array(
      z.object({
        chapterId: z.string().min(1).max(64),
        count: z.coerce.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(10),
  mix: Mix.nullish(),
});

export type Mix = z.infer<typeof Mix>;

/** Splits each chapter's count by the Easy / Medium / Hard percentages. */
export function splitByMix(
  chapters: readonly { chapterId: string; count: number }[],
  mix: Mix | null | undefined,
): TestPick[] {
  const total = mix ? mix.easy + mix.medium + mix.hard : 0;
  if (!mix || total <= 0) return chapters.map((c) => ({ ...c, difficulty: null }));
  return chapters.flatMap(({ chapterId, count }) => {
    const easy = Math.round((count * mix.easy) / total);
    const hard = Math.min(count - easy, Math.round((count * mix.hard) / total));
    const parts = [easy, count - easy - hard, hard];
    return DIFFICULTIES.flatMap((difficulty, i) =>
      (parts[i] ?? 0) > 0 ? [{ chapterId, count: parts[i] ?? 0, difficulty }] : [],
    );
  });
}

export const picksFor = (args: z.infer<typeof CreateArgs>) => splitByMix(args.chapters, args.mix);

export const createClassTestTool = writeTool({
  name: 'create_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    "Makes a class test (question paper) from the school's question bank: how many questions from each chapter, and optionally an Easy/Medium/Hard mix in per cent. Get chapter ids from list_chapters first. The teacher must approve it before it is made; never claim it is made.",
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Test name; defaults to the chapter name' },
      chapters: {
        type: 'array',
        items: {
          type: 'object',
          properties: { chapterId: { type: 'string' }, count: { type: 'integer' } },
          required: ['chapterId', 'count'],
        },
      },
      mix: {
        type: 'object',
        description: 'Per cent of Easy, Medium and Hard questions, e.g. 30/50/20',
        properties: {
          easy: { type: 'number' },
          medium: { type: 'number' },
          hard: { type: 'number' },
        },
      },
    },
    required: ['chapters'],
  },
  args: CreateArgs,
  async propose({ db, schoolId }, args) {
    const ids = [...new Set(args.chapters.map((c) => c.chapterId))];
    if (ids.length !== args.chapters.length) {
      throw new ApiError(400, 'invalid_input', 'Each chapter can be picked once.');
    }
    const rows = await bank(db, schoolId)
      .select(['c.id', 'c.name'])
      .where('c.id', 'in', ids)
      .execute();
    const names = new Map(rows.map((r) => [r.id, r.name]));
    if (names.size !== ids.length) {
      throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
    }
    const first = names.get(args.chapters[0]?.chapterId ?? '') ?? '';
    const name = args.name ?? `${first}${ids.length > 1 ? ' and more' : ''}: class test`;
    const fixed = { ...args, name: name.slice(0, 200), mix: args.mix ?? null };
    return {
      args: fixed,
      card: {
        name: fixed.name,
        chapters: args.chapters.map((c) => ({
          name: names.get(c.chapterId) ?? '',
          count: c.count,
        })),
        mix: fixed.mix,
        classes: [],
        opensAt: null,
        closesAt: null,
        durationMinutes: null,
      },
    };
  },
  async execute({ db, schoolId, userId }, args) {
    const { test } = await createClassTest(db, schoolId, userId, {
      name: args.name ?? 'Class test',
      picks: picksFor(args),
    });
    return {
      kind: 'class_test',
      testId: test.id,
      name: test.name,
      questionCount: test.questionCount,
    };
  },
});

/**
 * A date and time from the model, in Indian time unless it says otherwise:
 * "2026-12-14 10:00", "2026-12-14T10:00:00+05:30", "2026-12-14" (9 am) or "now".
 */
export function parseWhen(text: string, at = now()): number | null {
  const s = text.trim();
  if (/^now$/i.test(s)) return at;
  if (/^\d{9,11}$/.test(s)) return Number(s);
  const m =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(Z|[+-]\d{2}:?\d{2}|IST)?$/i.exec(
      s,
    );
  if (!m) return null;
  const [, date, h = '9', min = '00', sec = '00', zone] = m;
  const offset = !zone || /^IST$/i.test(zone) ? '+05:30' : zone;
  const ms = Date.parse(`${date}T${h.padStart(2, '0')}:${min}:${sec}${offset}`);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

export const When = z.union([z.string().max(40), z.number().int()]).transform((v, ctx) => {
  const at = typeof v === 'number' ? v : parseWhen(v);
  if (at === null) {
    ctx.addIssue({ code: 'custom', message: 'use YYYY-MM-DD HH:mm (Indian time)' });
    return z.NEVER;
  }
  return at;
});

const PublishArgs = z.object({
  testId: z.uuid(),
  name: z.string().trim().min(1).max(200).optional(),
  classIds: z.array(z.uuid()).max(30).default([]),
  /** Defaults to now. */
  opensAt: When.optional(),
  closesAt: When.optional(),
  durationMinutes: z.coerce.number().int().min(5).max(300).default(60),
  marksCorrect: z.coerce.number().int().min(1).max(10).default(4),
  marksWrong: z.coerce.number().int().min(0).max(10).default(1),
  shuffle: z.boolean().default(true),
  results: z.enum(['on_submit', 'after_close']).default('after_close'),
});

/** How long an exam stays open after its last possible start, when the model gives no end. */
const EXTRA_WINDOW = 30 * 60;

export const publishOnlineExamTool = writeTool({
  name: 'publish_online_exam',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Publishes a class test as a timed online exam for classes: when it opens and closes (Indian time, "YYYY-MM-DD HH:mm"; opens now by default), its duration (default 60 minutes) and marking (default +4/-1). Get the test id from list_class_tests (or make one first with create_class_test) and class ids from list_classes. The teacher must approve it before it is published.',
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      name: { type: 'string', description: 'Exam name; defaults to the test name' },
      classIds: { type: 'array', items: { type: 'string' } },
      opensAt: { type: 'string', description: 'YYYY-MM-DD HH:mm in Indian time, or "now"' },
      closesAt: { type: 'string', description: 'YYYY-MM-DD HH:mm; defaults to shortly after' },
      durationMinutes: { type: 'integer' },
      marksCorrect: { type: 'integer' },
      marksWrong: { type: 'integer' },
    },
    required: ['testId'],
  },
  args: PublishArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    requireMcqTest(test, 'an online exam');
    const opensAt = Math.max(args.opensAt ?? now(), now());
    const closesAt = args.closesAt ?? opensAt + args.durationMinutes * 60 + EXTRA_WINDOW;
    if (closesAt <= opensAt) {
      throw new ApiError(400, 'invalid_input', 'The exam must close after it opens.');
    }
    const classIds = [...new Set(args.classIds)];
    const classes =
      classIds.length === 0
        ? []
        : await db.query
            .selectFrom('school_classes')
            .select(['id', 'name'])
            .where('school_id', '=', schoolId)
            .where('id', 'in', classIds)
            .execute();
    if (classes.length !== classIds.length) {
      throw new ApiError(404, 'class_not_found', 'One of those classes no longer exists.');
    }
    const fixed = { ...args, name: args.name ?? test.name, classIds, opensAt, closesAt };
    return {
      args: fixed,
      card: {
        name: fixed.name,
        chapters: [],
        mix: null,
        classes: classes.map((k) => k.name),
        opensAt,
        closesAt,
        durationMinutes: args.durationMinutes,
      },
    };
  },
  async execute({ db, env, schoolId, userId }, args) {
    const { exam } = await createExam(env, db, schoolId, userId, {
      ...args,
      name: args.name ?? 'Online exam',
      opensAt: args.opensAt ?? now(),
      closesAt: args.closesAt ?? (args.opensAt ?? now()) + args.durationMinutes * 60 + EXTRA_WINDOW,
      // The chat publishes the plain kind: one attempt, no fullscreen rule.
      maxAttempts: 1,
      requireFullscreen: false,
      violationLimit: null,
    });
    return {
      kind: 'online_exam',
      examId: exam.id,
      name: exam.name,
      code: exam.code,
      opensAt: exam.opensAt,
      closesAt: exam.closesAt,
    };
  },
});
