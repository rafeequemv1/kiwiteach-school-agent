import type { TestQuestion } from '@kiwiteach/shared';
import * as z from 'zod';
import { CreateArgs, createClassTestTool, MAX_PAPER_QUESTIONS, makePaper } from '../ai/tools/write';
import { loadTest } from '../lib/class-test';
import { mcpTool } from './types';

/**
 * The two tools made for outside apps (decision 0033): make a question paper
 * from the bank, and read a paper with its answers and explanations. A new
 * paper is a draft only the school's staff can see.
 */

const PER_PAGE = 20;
const letter = (i: number) => String.fromCharCode(65 + i);

export const createPaper = mcpTool({
  name: 'create_class_test',
  readOnly: false,
  permission: 'tests.write',
  description: `Makes a new question paper (class test) from the school's question bank and saves it as a draft in KiwiTeach. For a whole NEET, JEE Main, JEE Advanced or IISER paper give only exam (and questions or subjects if asked). Otherwise give how many questions from each chapter, with chapter ids from list_chapters. An Easy/Medium/Hard mix in per cent is optional. Questions the school has not used yet are picked first. Tell the teacher what you will make before calling it. At most ${MAX_PAPER_QUESTIONS} questions. Students cannot see the paper until the teacher uses it in KiwiTeach.`,
  parameters: createClassTestTool.parameters,
  args: CreateArgs,
  async run(t, asked) {
    const { args } = (await createClassTestTool.propose(t, asked)) as { args: typeof asked };
    const { test, shortfalls } = await makePaper(t.db, t.schoolId, t.userId, args);
    return {
      count: test.questionCount,
      data: {
        testId: test.id,
        name: test.name,
        questions: test.questionCount,
        ...(shortfalls.length > 0 && { chaptersWithFewerQuestions: shortfalls }),
        next: 'Saved as a draft under Class tests in KiwiTeach. Read it with get_test_questions; print, edit or publish it in KiwiTeach.',
      },
    };
  },
});

/** The right answer in words a reader can check, or null when the question has none. */
function answerOf(q: z.infer<typeof TestQuestion>): string | null {
  if (q.correctIndex !== null) return letter(q.correctIndex);
  if (q.acceptedOptions?.length) {
    return q.acceptedOptions.map((set) => set.map(letter).join(', ')).join(' or ');
  }
  if (q.acceptedNumbers?.length) {
    return q.acceptedNumbers.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(' or ');
  }
  return null;
}

const hasPicture = (q: z.infer<typeof TestQuestion>) =>
  q.figureUrl !== null ||
  Object.keys(q.stemImageUrls).length > 0 ||
  Object.keys(q.optionImageUrls).length > 0;

export const getTestQuestions = mcpTool({
  name: 'get_test_questions',
  readOnly: true,
  permission: 'tests.write',
  description: `Reads the questions of one of the school's papers in full, ${PER_PAGE} at a time: text (maths in LaTeX), options, right answer and explanation. Get the test id from list_class_tests or create_class_test. hasPicture means the question needs a figure, which is shown in KiwiTeach only.`,
  parameters: {
    type: 'object',
    properties: {
      testId: { type: 'string' },
      from: { type: 'integer', minimum: 1, description: 'First question number; default 1' },
      answers: {
        type: 'boolean',
        description: 'false leaves out the answers and explanations; default true',
      },
    },
    required: ['testId'],
  },
  args: z.object({
    testId: z.uuid(),
    from: z.coerce.number().int().min(1).max(1000).default(1),
    answers: z.boolean().default(true),
  }),
  async run({ db, schoolId }, { testId, from, answers }) {
    const test = await loadTest(db, schoolId, testId);
    const page = test.questions.slice(from - 1, from - 1 + PER_PAGE).map((q, i) => ({
      n: from + i,
      chapter: q.chapterName,
      difficulty: q.difficulty,
      kind: q.kind,
      question: q.questionText,
      ...(q.options.length > 0 && {
        options: Object.fromEntries(q.options.map((o, k) => [letter(k), o])),
      }),
      ...(q.matchTable && { matchTable: q.matchTable }),
      ...(!q.matchTable && q.columnA && { columnA: q.columnA, columnB: q.columnB }),
      ...(hasPicture(q) && { hasPicture: true }),
      ...(answers && { answer: answerOf(q), explanation: q.explanation }),
    }));
    const written = test.written.slice(from - 1, from - 1 + PER_PAGE).map((q, i) => ({
      n: from + i,
      section: q.section,
      question: q.text,
      marks: q.marks,
      ...(answers && { markingScheme: q.answer }),
    }));
    const shown = from - 1 + Math.max(page.length, written.length);
    return {
      count: test.questionCount,
      detail: test.name,
      data: {
        name: test.name,
        total: test.questionCount,
        questions: test.paperKind === 'written' ? written : page,
        nextFrom: shown < test.questionCount ? shown + 1 : null,
      },
    };
  },
});
