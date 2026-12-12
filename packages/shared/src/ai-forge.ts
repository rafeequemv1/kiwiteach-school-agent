import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * New questions the AI writes from chapters' text (the old app's "forge"),
 * for the class test creator and the chat's draft_questions_from_chapters
 * tool. A draft (ai_question_drafts, kind 'chapters') is written in chunks,
 * in the JobRunner Durable Object, metered against the school's AI
 * allowance and the platform ceiling. The teacher then adds it to a test
 * (here) or approves save_questions_as_test in the chat; saved questions are
 * the school's own, marked as written by AI.
 */

export const FORGE_MAX_QUESTIONS = 30;
export const FORGE_MAX_CHAPTERS = 5;
/** Questions one model request writes. */
export const FORGE_CHUNK = 5;

export const FORGE_DIFFICULTIES = ['Mixed', 'Easy', 'Medium', 'Hard'] as const;
export type ForgeDifficulty = (typeof FORGE_DIFFICULTIES)[number];
/** Question styles the model writes; all are four-option multiple choice. */
export const FORGE_KINDS = ['mcq', 'assertion_reason', 'statement_based'] as const;
export type ForgeKind = (typeof FORGE_KINDS)[number];

const ChapterId = z.string().trim().min(1).max(64);

export const ForgeSpec = z.strictObject({
  chapterIds: z.array(ChapterId).min(1).max(FORGE_MAX_CHAPTERS),
  count: z.number().int().min(1).max(FORGE_MAX_QUESTIONS),
  difficulty: z.enum(FORGE_DIFFICULTIES).default('Mixed'),
  kinds: z.array(z.enum(FORGE_KINDS)).min(1).max(3).default(['mcq']),
  focus: z.string().trim().max(200).optional(),
});
export type ForgeSpec = z.infer<typeof ForgeSpec>;

export const ForgeChapter = z.object({
  id: z.string(),
  name: z.string(),
  /** Bank questions the school can use from this chapter. */
  bankCount: z.number(),
  /** Whether the chapter has text to write from. */
  hasText: z.boolean(),
});

export const ForgeEstimateResponse = z.object({
  chapters: z.array(ForgeChapter),
  /** The most this may cost, in micro-dollars (reserved, then the real cost is booked). */
  estimateMicros: z.number(),
  /** The school's allowance this month; null when the school has none set. */
  allowance: z
    .object({ limitMicros: z.number(), spentMicros: z.number(), reservedMicros: z.number() })
    .nullable(),
});

export const ForgeDraftSummary = z.object({
  id: z.string(),
  status: z.enum(['generating', 'ready', 'failed']),
  count: z.number(),
  target: z.number(),
});
export const ForgeStartResponse = z.object({ draft: ForgeDraftSummary });

export const ForgeDraftParams = z.object({ schoolId: z.uuid(), draftId: z.uuid() });
/** Add to a test just made, or make a new test of the draft alone (no bank questions fit). */
export const ForgeAttachBody = z.union([
  z.strictObject({ testId: z.uuid() }),
  z.strictObject({
    name: z.string().trim().min(1).max(200),
    folderId: z.uuid().nullable().optional(),
    scheduledOn: z.iso.date().nullable().optional(),
  }),
]);
export const ForgeAttachResponse = z.object({ testId: z.string(), added: z.number() });

/** A picture from a chapter for a slide: the chapter's figures, then its questions' figures. */
export const SlideFigure = z.object({
  /** Same-origin path under /files/. */
  url: z.string(),
  caption: z.string(),
  source: z.enum(['chapter', 'question']),
});
export type SlideFigure = z.infer<typeof SlideFigure>;
export const SlideFiguresParams = z.object({ schoolId: z.uuid(), chapterId: ChapterId });
export const SlideFiguresResponse = z.object({ figures: z.array(SlideFigure) });

export const aiForgeRoutes = {
  aiForgeEstimate: {
    method: 'POST',
    path: '/api/schools/:schoolId/ai/forge/estimate',
    body: ForgeSpec,
    response: ForgeEstimateResponse,
  },
  aiForgeStart: {
    method: 'POST',
    path: '/api/schools/:schoolId/ai/forge',
    body: ForgeSpec,
    response: ForgeStartResponse,
  },
  aiForgeAttach: {
    method: 'POST',
    path: '/api/schools/:schoolId/ai/forge/:draftId/attach',
    body: ForgeAttachBody,
    response: ForgeAttachResponse,
  },
  slideFigures: {
    method: 'GET',
    path: '/api/schools/:schoolId/chapters/:chapterId/slide-figures',
    response: SlideFiguresResponse,
  },
} as const satisfies Record<string, RouteSpec>;
