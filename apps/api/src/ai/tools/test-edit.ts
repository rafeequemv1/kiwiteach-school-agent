import * as z from 'zod';
import { ApiError } from '../../errors';
import { bank, loadTest, pickQuestions } from '../../lib/class-test';
import {
  deleteClassTest,
  replaceTestQuestion,
  setTestQuestions,
  updateClassTest,
} from '../../lib/class-test-edit';
import { findTest, unscheduleClassTest } from '../../lib/class-test-schedule';
import { requireMcqTest } from '../../lib/written-test';
import { blankCard, type ToolEnv, writeTool } from './types';
import { Mix, splitByMix } from './write';

/**
 * Changing a class test from the chat: rename it, remove, replace or add
 * questions, change its difficulty mix, take it off the calendar, delete it.
 * Like every write tool these only propose; the change runs on approval.
 */

const Numbers = z.array(z.coerce.number().int().min(1).max(300)).max(100);

const EditArgs = z.object({
  testId: z.uuid(),
  name: z.string().trim().min(1).max(200).optional(),
  remove: Numbers.optional(),
  replace: Numbers.optional(),
  add: z
    .array(
      z.object({
        chapterId: z.string().min(1).max(64),
        count: z.coerce.number().int().min(1).max(100),
      }),
    )
    .max(10)
    .optional(),
  mix: Mix.nullish(),
  /** Filled in by propose from the question numbers, so a later edit cannot shift them. */
  removeIds: z.array(z.string().max(64)).max(100).optional(),
  replaceIds: z.array(z.string().max(64)).max(100).optional(),
  /** The teacher's switch, set by propose: pick only questions never used before. */
  fresh: z.boolean().optional(),
});
type EditArgs = z.infer<typeof EditArgs>;

/** The test's questions per chapter, in first-seen order. */
function chapterCounts(questions: readonly { chapterId: string }[]) {
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(q.chapterId, (counts.get(q.chapterId) ?? 0) + 1);
  return [...counts].map(([chapterId, count]) => ({ chapterId, count }));
}

async function pickAll(
  { db, schoolId }: ToolEnv,
  chapters: readonly { chapterId: string; count: number }[],
  { mix, fresh }: Pick<EditArgs, 'mix' | 'fresh'>,
  excludeTest?: string,
) {
  const out: string[] = [];
  for (const pick of splitByMix(chapters, mix)) {
    for (const id of await pickQuestions(
      db,
      schoolId,
      { ...pick, ...(fresh && { fresh }) },
      excludeTest,
    )) {
      if (!out.includes(id)) out.push(id);
    }
  }
  return out;
}

export const editClassTestTool = writeTool({
  name: 'edit_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Changes a class test: rename it, remove or replace questions by their number (1 = first; replace keeps the chapter and difficulty), add questions from chapters, or re-pick all its questions with a new Easy/Medium/Hard mix (same chapters and count). Get the test id from list_class_tests and question numbers from get_class_test. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      name: { type: 'string', description: 'New name' },
      remove: { type: 'array', items: { type: 'integer' }, description: 'Question numbers' },
      replace: { type: 'array', items: { type: 'integer' }, description: 'Question numbers' },
      add: {
        type: 'array',
        items: {
          type: 'object',
          properties: { chapterId: { type: 'string' }, count: { type: 'integer' } },
          required: ['chapterId', 'count'],
        },
      },
      mix: {
        type: 'object',
        description: 'New per cent of Easy, Medium and Hard, e.g. 30/50/20',
        properties: {
          easy: { type: 'number' },
          medium: { type: 'number' },
          hard: { type: 'number' },
        },
      },
    },
    required: ['testId'],
  },
  args: EditArgs,
  async propose({ db, schoolId, freshOnly }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    if (args.remove?.length || args.replace?.length || args.add?.length || args.mix) {
      requireMcqTest(test, 'changing its questions from the bank');
    }
    const remove = [...new Set(args.remove ?? [])].sort((a, b) => a - b);
    const replace = [...new Set(args.replace ?? [])]
      .filter((n) => !remove.includes(n))
      .sort((a, b) => a - b);
    const tooHigh = [...remove, ...replace].find((n) => n > test.questionCount);
    if (tooHigh !== undefined) {
      throw new ApiError(
        400,
        'invalid_input',
        `This test has ${test.questionCount} questions; there is no question ${tooHigh}.`,
      );
    }
    const add = args.add ?? [];
    const addIds = [...new Set(add.map((a) => a.chapterId))];
    if (addIds.length !== add.length) {
      throw new ApiError(400, 'invalid_input', 'Each chapter can be added once.');
    }
    const names = new Map(
      addIds.length === 0
        ? []
        : (
            await bank(db, schoolId)
              .select(['c.id', 'c.name'])
              .where('c.id', 'in', addIds)
              .execute()
          ).map((r) => [r.id, r.name]),
    );
    if (names.size !== addIds.length) {
      throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
    }
    const rename = args.name && args.name !== test.name ? args.name : undefined;
    if (!rename && !remove.length && !replace.length && !add.length && !args.mix) {
      throw new ApiError(400, 'invalid_input', 'Nothing to change.');
    }
    if (remove.length === test.questionCount && !add.length) {
      throw new ApiError(400, 'invalid_input', 'A test needs at least one question.');
    }
    const idAt = (n: number) => test.questions[n - 1]?.id ?? '';
    const fixed: EditArgs = {
      testId: args.testId,
      ...(rename && { name: rename }),
      ...(remove.length && { remove, removeIds: remove.map(idAt) }),
      ...(replace.length && { replace, replaceIds: replace.map(idAt) }),
      ...(add.length && { add }),
      mix: args.mix ?? null,
      fresh: freshOnly ?? false,
    };
    return {
      args: fixed,
      card: blankCard(test.name, {
        chapters: add.map((a) => ({ name: names.get(a.chapterId) ?? '', count: a.count })),
        mix: fixed.mix ?? null,
        change: { rename: rename ?? null, remove, replace },
      }),
    };
  },
  async execute(t, args) {
    const { db, schoolId } = t;
    const testId = args.testId;
    if (args.name) await updateClassTest(db, schoolId, testId, { name: args.name });
    let test = await loadTest(db, schoolId, testId);
    const removed = new Set(args.removeIds ?? []);
    if (removed.size > 0) {
      test = await setTestQuestions(
        db,
        schoolId,
        testId,
        test.questions.filter((q) => !removed.has(q.id)).map((q) => q.id),
      );
    }
    if (args.mix) {
      // Re-pick every question: the same chapters and count, the new mix.
      const picked = await pickAll(t, chapterCounts(test.questions), args);
      if (picked.length === 0) throw new ApiError(409, 'no_questions', 'No questions match.');
      test = await setTestQuestions(db, schoolId, testId, picked);
    } else {
      const present = new Set(test.questions.map((q) => q.id));
      for (const id of args.replaceIds ?? []) {
        if (present.has(id))
          test = await replaceTestQuestion(db, schoolId, testId, id, { fresh: args.fresh });
      }
    }
    if (args.add?.length) {
      const more = await pickAll(t, args.add, args, testId);
      if (more.length === 0) throw new ApiError(409, 'no_questions', 'No questions match.');
      test = await setTestQuestions(db, schoolId, testId, [
        ...test.questions.map((q) => q.id),
        ...more,
      ]);
    }
    return {
      kind: 'change',
      tool: 'edit_class_test',
      name: test.name,
      count: test.questionCount,
      day: null,
      at: null,
      id: test.id,
    };
  },
});

const TestArgs = z.object({ testId: z.uuid() });
const testParam = {
  type: 'object' as const,
  properties: { testId: { type: 'string' } },
  required: ['testId'],
};

export const deleteClassTestTool = writeTool({
  name: 'delete_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Deletes a class test (online exams already published from it keep their copy). Get the test id from list_class_tests. The teacher must approve it first.',
  parameters: testParam,
  args: TestArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    return {
      args,
      card: blankCard(test.name, { change: { fromDay: test.scheduledOn ?? null } }),
    };
  },
  async execute({ db, schoolId }, args) {
    const test = await findTest(db, schoolId, args.testId);
    await deleteClassTest(db, schoolId, args.testId);
    return {
      kind: 'change',
      tool: 'delete_class_test',
      name: test.name,
      count: null,
      day: null,
      at: null,
      id: null,
    };
  },
});

export const unscheduleClassTestTool = writeTool({
  name: 'unschedule_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Cancels a scheduled class test: takes it off the calendar (the test itself is kept). To move it to another day use schedule_class_test instead. The teacher must approve it first.',
  parameters: testParam,
  args: TestArgs,
  async propose({ db, schoolId }, args) {
    const test = await findTest(db, schoolId, args.testId);
    if (!test.scheduled_on) {
      throw new ApiError(409, 'not_scheduled', 'This test is not on the calendar.');
    }
    return { args, card: blankCard(test.name, { change: { fromDay: test.scheduled_on } }) };
  },
  async execute({ db, schoolId }, args) {
    const done = await unscheduleClassTest(db, schoolId, args.testId);
    return {
      kind: 'change',
      tool: 'unschedule_class_test',
      name: done.name,
      count: null,
      day: done.wasOn,
      at: null,
      id: done.id,
    };
  },
});
