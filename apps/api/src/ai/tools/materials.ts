import { FLAG_REASONS } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { bank, loadTest } from '../../lib/class-test';
import { schoolMaterials } from '../../lib/materials';
import { reachableQuestion, reportQuestion } from '../../lib/question-reports';
import { blankCard, readTool, shortStem, type ToolEnv, writeTool } from './types';

/** Study materials for a chapter, and reporting a faulty bank question. */

const MATERIALS_SHOWN = 30;

export const listStudyMaterials = readTool({
  name: 'list_study_materials',
  kind: 'read',
  permission: 'questions.read',
  description:
    "Lists the study materials (notes, files, links, videos) for a chapter of the school's collections. Get the chapter id from list_chapters.",
  parameters: {
    type: 'object',
    properties: { chapterId: { type: 'string' } },
    required: ['chapterId'],
  },
  args: z.object({ chapterId: z.string().min(1).max(64) }),
  async run({ db, schoolId }, { chapterId }) {
    const chapter = await bank(db, schoolId)
      .select(['c.id', 'c.kb_id', 'c.name'])
      .where('c.id', '=', chapterId)
      .executeTakeFirst();
    if (!chapter) throw new ApiError(404, 'chapter_not_found', 'That chapter is not available.');
    const rows = await schoolMaterials(db, schoolId, chapter.kb_id, chapter.id);
    return {
      count: rows.length,
      detail: chapter.name,
      data: {
        chapter: chapter.name,
        materials: rows.slice(0, MATERIALS_SHOWN).map((m) => ({
          title: m.title,
          kind: m.kind,
          forChapter: m.chapter_id === chapter.id ? chapter.name : 'whole collection',
          description: m.description ? shortStem(m.description, 160) : null,
          link: m.url,
          file: m.file_name,
        })),
        more: rows.length > MATERIALS_SHOWN,
      },
    };
  },
});

const ReportArgs = z
  .object({
    questionId: z.string().min(1).max(64).optional(),
    testId: z.uuid().optional(),
    number: z.coerce.number().int().min(1).max(300).optional(),
    reason: z.enum(FLAG_REASONS),
  })
  .refine((a) => a.questionId || (a.testId && a.number), {
    message: 'give questionId, or testId and number',
  });

/** The question asked for: by id, or by its number in a class test. */
async function questionOf({ db, schoolId }: ToolEnv, args: z.infer<typeof ReportArgs>) {
  if (args.questionId) return reachableQuestion(db, schoolId, args.questionId);
  const test = await loadTest(db, schoolId, args.testId ?? '');
  const q = test.questions[(args.number ?? 0) - 1];
  if (!q) throw new ApiError(404, 'question_not_found', 'That test has no such question.');
  return reachableQuestion(db, schoolId, q.id);
}

export const reportQuestionTool = writeTool({
  name: 'report_question',
  kind: 'write',
  permission: 'questions.read',
  description:
    "Reports a faulty question in the school's bank (reason out_of_syllabus or incorrect_figure); the school's tests then skip it and KiwiTeach reviews it. Give the questionId from search_questions, or a class test id and the question's number. The teacher must approve it first.",
  parameters: {
    type: 'object',
    properties: {
      questionId: { type: 'string' },
      testId: { type: 'string' },
      number: { type: 'integer', description: "The question's number in that test" },
      reason: { type: 'string', enum: [...FLAG_REASONS] },
    },
    required: ['reason'],
  },
  args: ReportArgs,
  async propose(t, args) {
    const q = await questionOf(t, args);
    return {
      args: { questionId: q.id, reason: args.reason },
      card: blankCard(shortStem(q.question_text, 120), {
        change: { reason: args.reason, question: shortStem(q.question_text, 150) },
      }),
    };
  },
  async execute({ db, schoolId, userId }, args) {
    const q = await reachableQuestion(db, schoolId, args.questionId ?? '');
    await reportQuestion(db, schoolId, userId, q.id, args.reason);
    return {
      kind: 'change',
      tool: 'report_question',
      name: shortStem(q.question_text, 120),
      count: null,
      day: args.reason,
      at: null,
      id: null,
    };
  },
});
