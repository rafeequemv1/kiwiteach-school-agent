import { TEST_STATUSES } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { loadTest } from '../../lib/class-test';
import { checkClasses } from '../../lib/class-test-checks';
import { duplicateClassTest } from '../../lib/class-test-copy';
import { setTestQuestions, updateClassTest } from '../../lib/class-test-edit';
import { folderName } from './folders';
import { blankCard, writeTool } from './types';

/**
 * More class test changes from the chat: copy a test, set its status, give
 * it classes, and put its questions in a new order. Each proposes a card.
 */

const DuplicateArgs = z.object({
  testId: z.uuid(),
  name: z.string().trim().min(1).max(200).optional(),
  /** Leave out to keep the original's folder; null for the top. */
  folderId: z.uuid().nullish(),
});

export const duplicateClassTestTool = writeTool({
  name: 'duplicate_class_test',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Copies a class test as a draft with the same questions and classes, never its date. Optional new name and folder (folderId from list_test_folders, null for the top). The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      name: { type: 'string', description: 'Name of the copy; default "<name> (copy)"' },
      folderId: { type: ['string', 'null'] },
    },
    required: ['testId'],
  },
  args: DuplicateArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    const folderId = args.folderId === undefined ? test.folderId : args.folderId;
    const folder = await folderName(db, schoolId, folderId);
    const name = args.name ?? `${test.name.slice(0, 193)} (copy)`;
    return {
      args: { testId: args.testId, name, folderId },
      card: blankCard(test.name, { change: { rename: name, folder } }),
    };
  },
  async execute({ db, schoolId, userId }, args) {
    const copy = await duplicateClassTest(db, schoolId, userId, args.testId, {
      ...(args.name !== undefined && { name: args.name }),
      ...(args.folderId !== undefined && { folderId: args.folderId }),
    });
    return {
      kind: 'change',
      tool: 'duplicate_class_test',
      name: copy.name,
      count: copy.questionCount,
      day: null,
      at: null,
      id: copy.id,
    };
  },
});

const StatusArgs = z.object({ testId: z.uuid(), status: z.enum(TEST_STATUSES) });

export const setTestStatusTool = writeTool({
  name: 'set_test_status',
  kind: 'write',
  permission: 'tests.write',
  description: `Sets a class test's status: ${TEST_STATUSES.join(', ')}. To put it on the calendar use schedule_class_test; to take it off, unschedule_class_test. The teacher must approve it first.`,
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      status: { type: 'string', enum: [...TEST_STATUSES] },
    },
    required: ['testId', 'status'],
  },
  args: StatusArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    if (test.status === args.status) {
      throw new ApiError(409, 'no_change', `This test is already "${args.status}".`);
    }
    return { args, card: blankCard(test.name, { change: { status: args.status } }) };
  },
  async execute({ db, schoolId }, args) {
    const test = await updateClassTest(db, schoolId, args.testId, { status: args.status });
    return {
      kind: 'change',
      tool: 'set_test_status',
      name: test.name,
      count: null,
      day: args.status,
      at: null,
      id: test.id,
    };
  },
});

const ClassesArgs = z.object({
  testId: z.uuid(),
  /** Every class the test is for; an empty list takes all classes off it. */
  classIds: z.array(z.uuid()).max(30),
});

export const assignTestClassesTool = writeTool({
  name: 'assign_test_classes',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Sets which classes a class test is for (replaces the current list; an empty list clears it). Class ids come from list_classes. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      classIds: { type: 'array', items: { type: 'string' } },
    },
    required: ['testId', 'classIds'],
  },
  args: ClassesArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    const ids = await checkClasses(db, schoolId, args.classIds);
    const rows =
      ids.length === 0
        ? []
        : await db.query
            .selectFrom('school_classes')
            .select(['id', 'name'])
            .where('school_id', '=', schoolId)
            .where('id', 'in', ids)
            .execute();
    return {
      args: { testId: args.testId, classIds: ids },
      card: blankCard(test.name, { classes: rows.map((r) => r.name) }),
    };
  },
  async execute({ db, schoolId }, args) {
    const test = await updateClassTest(db, schoolId, args.testId, { classIds: args.classIds });
    return {
      kind: 'change',
      tool: 'assign_test_classes',
      name: test.name,
      count: args.classIds.length,
      day: null,
      at: null,
      id: test.id,
    };
  },
});

const Numbers = z.array(z.coerce.number().int().min(1).max(300)).max(300);
const OrderArgs = z.object({
  testId: z.uuid(),
  /** Two question numbers to swap. */
  swap: Numbers.length(2).optional(),
  /** Or: the old question numbers in their new order (the rest keep their order after them). */
  order: Numbers.min(1).optional(),
  /** Filled in by propose: the question ids in the new order. */
  ids: z.array(z.string().max(64)).max(300).optional(),
});

/** The new order as old question numbers: swapped, or listed first then the rest. */
export function newOrder(count: number, swap?: number[], order?: number[]): number[] {
  const all = Array.from({ length: count }, (_, i) => i + 1);
  if (swap) {
    const [a = 0, b = 0] = swap;
    [all[a - 1], all[b - 1]] = [b, a];
    return all;
  }
  const first = [...new Set(order ?? [])];
  return [...first, ...all.filter((n) => !first.includes(n))];
}

export const reorderTestQuestionsTool = writeTool({
  name: 'reorder_test_questions',
  kind: 'write',
  permission: 'tests.write',
  description:
    "Changes the order of a class test's questions: swap two question numbers, or give question numbers in their new order (those left out follow in their current order). Question numbers come from get_class_test. The teacher must approve it first.",
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      swap: { type: 'array', items: { type: 'integer' }, description: 'Two question numbers' },
      order: { type: 'array', items: { type: 'integer' }, description: 'Question numbers' },
    },
    required: ['testId'],
  },
  args: OrderArgs,
  async propose({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    if (!args.swap === !args.order) {
      throw new ApiError(400, 'invalid_input', 'Give either two numbers to swap or a new order.');
    }
    const asked = [...(args.swap ?? []), ...(args.order ?? [])];
    const tooHigh = asked.find((n) => n > test.questionCount);
    if (tooHigh !== undefined) {
      throw new ApiError(
        400,
        'invalid_input',
        `This test has ${test.questionCount} questions; there is no question ${tooHigh}.`,
      );
    }
    if (args.swap && args.swap[0] === args.swap[1]) {
      throw new ApiError(400, 'invalid_input', 'Pick two different questions to swap.');
    }
    const order = newOrder(test.questionCount, args.swap, args.order);
    if (order.every((n, i) => n === i + 1)) {
      throw new ApiError(409, 'no_change', 'That is already the order.');
    }
    const ids = order.map((n) => test.questions[n - 1]?.id ?? '');
    return {
      args: {
        testId: args.testId,
        ...(args.swap && { swap: args.swap }),
        ...(args.order && { order: args.order }),
        ids,
      },
      card: blankCard(test.name, { change: { order } }),
    };
  },
  async execute({ db, schoolId }, args) {
    const test = await loadTest(db, schoolId, args.testId);
    const now = new Set(test.questions.map((q) => q.id));
    const ids = args.ids ?? [];
    // The test changed since the card was made: refuse rather than drop or add questions.
    if (ids.length !== now.size || !ids.every((id) => now.has(id))) {
      throw new ApiError(
        409,
        'test_changed',
        'The test changed since; ask again for the new order.',
      );
    }
    const done = await setTestQuestions(db, schoolId, args.testId, ids);
    return {
      kind: 'change',
      tool: 'reorder_test_questions',
      name: done.name,
      count: done.questionCount,
      day: null,
      at: null,
      id: done.id,
    };
  },
});
