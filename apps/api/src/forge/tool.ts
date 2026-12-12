import { FORGE_KINDS, FORGE_MAX_CHAPTERS, FORGE_MAX_QUESTIONS, ForgeSpec } from '@kiwiteach/shared';
import * as z from 'zod';
import { readTool, shortStem } from '../ai/tools/types';
import { draftQuestions } from './chunk';
import { createForgeDraft, MAX_BANK_MIX, runOrStart } from './drafts';

/**
 * The chat's draft_questions_from_chapters: new questions written from the
 * text of chapters in the school's bank, optionally mixed with bank
 * questions, kept as a draft the Paper panel shows. A short draft is written
 * straight away; a longer one goes on in the background and the Paper panel
 * shows its progress. save_questions_as_test then saves it after approval.
 */

const Args = z.object({
  chapterIds: z
    .preprocess((v) => (typeof v === 'string' ? [v] : v), z.array(z.string().trim().min(1).max(64)))
    .pipe(z.array(z.string()).min(1).max(FORGE_MAX_CHAPTERS)),
  count: z.coerce.number().int().min(1).max(FORGE_MAX_QUESTIONS).default(10),
  difficulty: z.enum(['Easy', 'Medium', 'Hard', 'Mixed']).default('Mixed'),
  kinds: z
    .preprocess((v) => (typeof v === 'string' ? [v] : v), z.array(z.enum(FORGE_KINDS)).min(1))
    .default(['mcq']),
  focus: z.string().trim().max(200).optional(),
  bankCount: z.coerce.number().int().min(0).max(MAX_BANK_MIX).default(0),
});

export const draftQuestionsFromChapters = readTool({
  name: 'draft_questions_from_chapters',
  kind: 'read',
  permission: 'ai.use',
  description:
    "Writes NEW questions from the text of one or more chapters in the school's bank (chapter ids from list_chapters) and keeps them as a draft the teacher sees in the Paper panel. Use it when the teacher asks to generate, create or write new questions for a chapter, or when a chapter has too few bank questions. bankCount mixes that many existing bank questions into the same draft. To save the draft as a class test, call save_questions_as_test with the draftId it returns.",
  parameters: {
    type: 'object',
    properties: {
      chapterIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'Chapter ids from list_chapters (1 to 5)',
      },
      count: { type: 'integer', description: 'New questions to write (1 to 30), default 10' },
      difficulty: { type: 'string', enum: ['Easy', 'Medium', 'Hard', 'Mixed'] },
      kinds: {
        type: 'array',
        items: { type: 'string', enum: [...FORGE_KINDS] },
        description: 'Question styles, default ["mcq"]',
      },
      focus: { type: 'string', description: 'A topic within the chapters to focus on' },
      bankCount: {
        type: 'integer',
        description: 'Existing bank questions to mix in (0 to 30), default 0',
      },
    },
    required: ['chapterIds'],
  },
  args: Args,
  async run(t, args) {
    const spec = ForgeSpec.parse({
      chapterIds: [...new Set(args.chapterIds)],
      count: args.count,
      difficulty: args.difficulty,
      kinds: [...new Set(args.kinds)],
      ...(args.focus && { focus: args.focus }),
    });
    const f = { ...t, requestId: t.requestId ?? null };
    const draft = await createForgeDraft(f, spec, { bankCount: args.bankCount });
    const status = await runOrStart(f, draft.id, spec.count);
    const row = await t.db.query
      .selectFrom('ai_question_drafts')
      .select(['questions', 'error'])
      .where('school_id', '=', t.schoolId)
      .where('user_id', '=', t.userId)
      .where('id', '=', draft.id)
      .executeTakeFirst();
    const questions = draftQuestions(row?.questions ?? '[]');
    return {
      count: questions.length,
      detail: draft.chapters
        .map((c) => c.name)
        .join(', ')
        .slice(0, 120),
      data: {
        draftId: draft.id,
        title: draft.title,
        status,
        newQuestionsAsked: spec.count,
        bankQuestionsMixed: draft.bankMixed,
        error: status === 'failed' ? (row?.error ?? 'No questions could be written.') : null,
        questions: questions.slice(0, 12).map((q, i) => ({
          n: i + 1,
          from: q.bankQuestionId ? 'bank' : 'ai',
          difficulty: q.difficulty,
          stem: shortStem(q.text, 100),
        })),
        note:
          status === 'generating'
            ? 'The rest is being written in the background; the teacher sees progress in the Paper panel. Offer to save it with save_questions_as_test once it is ready.'
            : 'The teacher sees the full draft in the Paper panel, AI-written questions marked as such. To save it as a class test, call save_questions_as_test with this draftId.',
      },
    };
  },
});
