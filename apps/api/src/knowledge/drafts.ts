import type { TenantDb } from '@kiwiteach/db';
import { IMPORT_TYPES, ImportType, type QuestionDraft, stemHash } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { sql } from 'kysely';
import type * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { existingHashes } from '../lib/content-import';
import { parseOptions } from '../lib/references';
import { chapterOf, chapterText, contextWindow } from './context';
import { type Difficulty, type ParsedQuestion, readQuestions, runModel } from './generate';
import { questionSystem, type ResolvedPrompts } from './prompts';

/** AI question drafts (decision 0024): writing, reading and approving them. */

export const DRAFT_COLUMNS = [
  'd.id',
  'd.job_id',
  'd.kb_id',
  'd.chapter_id',
  'd.question_text',
  'd.options',
  'd.correct_index',
  'd.explanation',
  'd.difficulty',
  'd.question_type',
  'd.topic_tag',
  'd.model',
  'd.prompt_set_id',
  'd.prompt_set_name',
  'd.created_at',
] as const;

interface DraftRow {
  id: string;
  job_id: string | null;
  kb_id: string;
  chapter_id: string;
  question_text: string;
  options: string;
  correct_index: number | null;
  explanation: string | null;
  difficulty: Difficulty;
  question_type: z.infer<typeof ImportType>;
  topic_tag: string | null;
  prompt_set_name: string | null;
  created_at: number;
  chapter_name?: string | null;
}

export function toDraft(r: DraftRow): QuestionDraft {
  return {
    id: r.id,
    jobId: r.job_id,
    kbId: r.kb_id,
    chapterId: r.chapter_id,
    chapterName: r.chapter_name ?? null,
    questionText: r.question_text,
    options: parseOptions(r.options),
    correctIndex: r.correct_index,
    explanation: r.explanation,
    difficulty: r.difficulty,
    type: r.question_type,
    topic: r.topic_tag,
    promptSetName: r.prompt_set_name,
    createdAt: r.created_at,
  };
}

export async function readDraft(db: TenantDb, draftId: string) {
  const row = await db.query
    .selectFrom('kb_question_drafts as d')
    .leftJoin('chapters as ch', 'ch.id', 'd.chapter_id')
    .select([...DRAFT_COLUMNS, 'ch.name as chapter_name'])
    .where('d.id', '=', draftId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'draft_not_found', 'Draft not found.');
  return row;
}

export interface GenRequest {
  chapterId: string;
  type: z.infer<typeof ImportType>;
  /** One entry per question wanted, in order. */
  plan: Difficulty[];
  topic: string | null;
  prompts: ResolvedPrompts;
  /** Which part of the chapter text to read (see contextWindow). */
  window: number;
}

/**
 * Asks the model for `plan.length` questions from the chapter's knowledge.
 * Throws kb_no_context when the chapter has no text to work from.
 */
export async function generateFor(
  c: Context<AppEnv>,
  db: TenantDb,
  req: GenRequest,
): Promise<{ questions: (ParsedQuestion & { difficulty: Difficulty })[]; model: string }> {
  const chapter = await chapterOf(db, req.chapterId);
  const text = await chapterText(c.env, db, chapter);
  if (!text) {
    throw new ApiError(
      400,
      'kb_no_context',
      'Upload a PDF or text file for this chapter before generating.',
    );
  }
  const recent = await db.query
    .selectFrom('kb_question_drafts as d')
    .select('d.question_text')
    .where('d.chapter_id', '=', req.chapterId)
    .orderBy('d.created_at', 'desc')
    .limit(8)
    .execute();
  const counts = (['Easy', 'Medium', 'Hard'] as const)
    .map((d) => [d, req.plan.filter((p) => p === d).length] as const)
    .filter(([, n]) => n > 0)
    .map(([d, n]) => `${n} ${d}`)
    .join(', ');
  const user = [
    `Subject: ${chapter.subject_name ?? 'unknown'}. Class: ${chapter.class_name ?? 'unknown'}. Chapter: ${chapter.name}.`,
    req.topic ? `Focus on the topic: ${req.topic}.` : '',
    `Write ${req.plan.length} question${req.plan.length === 1 ? '' : 's'} (${counts}), in that order of difficulty.`,
    recent.length
      ? `Do not repeat these existing questions:\n${recent.map((r) => `- ${r.question_text.slice(0, 140)}`).join('\n')}`
      : '',
    `Chapter text:\n<<<\n${contextWindow(text, req.window)}\n>>>`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const maxTokens = Math.min(3500, 400 + req.plan.length * 450);
  const { reply, model } = await runModel(
    c,
    db,
    questionSystem(req.prompts.sections, req.type),
    user,
    maxTokens,
  );
  // The plan decides each question's difficulty; the model's own label is ignored.
  const questions = readQuestions(reply)
    .slice(0, req.plan.length)
    .map((q, i) => ({ ...q, difficulty: req.plan[i] ?? q.difficulty ?? 'Medium' }));
  return { questions, model };
}

export function draftValues(
  q: ParsedQuestion & { difficulty: Difficulty },
  ctx: {
    jobId: string | null;
    kbId: string;
    chapterId: string;
    type: z.infer<typeof ImportType>;
    topic: string | null;
    model: string;
    prompts: ResolvedPrompts;
    userId: string;
  },
) {
  return {
    id: crypto.randomUUID(),
    job_id: ctx.jobId,
    kb_id: ctx.kbId,
    chapter_id: ctx.chapterId,
    question_text: q.questionText,
    options: JSON.stringify(q.options),
    correct_index: q.correctIndex,
    explanation: q.explanation || null,
    difficulty: q.difficulty,
    question_type: ctx.type,
    topic_tag: q.topic || ctx.topic || null,
    model: ctx.model.slice(0, 100),
    prompt_set_id: ctx.prompts.setId,
    prompt_set_name: ctx.prompts.setName,
    created_by: ctx.userId,
  };
}

/**
 * Copies a draft into the bank as an unreviewed question of its chapter (it
 * joins the review queue) and removes the draft. Refuses an incomplete draft
 * and a stem the collection already has.
 */
export async function approveDraft(db: TenantDb, draftId: string, userId: string) {
  const d = await readDraft(db, draftId);
  const options = parseOptions(d.options);
  if (options.length < 2 || d.correct_index === null || d.correct_index >= options.length) {
    throw new ApiError(
      400,
      'draft_incomplete',
      'Give the question at least two options and an answer first.',
    );
  }
  const ch = await chapterOf(db, d.chapter_id);
  const hash = stemHash(d.question_text);
  if ((await existingHashes(db, ch.kb_id, [hash])).size > 0) {
    throw new ApiError(409, 'draft_duplicate', 'The collection already has this question.');
  }
  const questionId = crypto.randomUUID();
  await db.batch([
    db.query.insertInto('question_bank_neet').values({
      id: questionId,
      chapter_id: ch.id,
      question_text: d.question_text,
      options: JSON.stringify(options),
      correct_index: d.correct_index,
      difficulty: d.difficulty,
      question_type: IMPORT_TYPES[ImportType.safeParse(d.question_type).data ?? 'mcq'],
      explanation: d.explanation,
      topic_tag: d.topic_tag,
      chapter_name: ch.name,
      subject_name: ch.subject_name,
      class_name: ch.class_name,
      user_id: userId,
      created_at: new Date().toISOString(),
      sample_key: Math.random(),
      stem_hash: hash,
      source: 'ai_generated',
      prompt_set_id: d.prompt_set_id,
      prompt_set_name: d.prompt_set_name,
      prompt_generation_source: d.prompt_set_id ? 'cloud_set' : 'builtin_default',
      generation_model: d.model,
      tags: sql.lit('[]'),
      option_image_urls: sql.lit('{}'),
      stem_image_urls: sql.lit('{}'),
      visual_type: 'none',
      student_batch: 'regular',
      figure_high_density: 0,
      concept_index: 0,
      figure_layout: 'auto',
    }),
    db.query.deleteFrom('kb_question_drafts').where('id', '=', draftId),
  ]);
  return questionId;
}
