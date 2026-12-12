import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BankQuestion } from './question-bank';

/**
 * The AI quality check for KiwiTeach operators: an AI review of a chapter's
 * questions (answer correctness, ambiguity, formatting, out of syllabus), run
 * in batches, with findings to fix in the question editor or dismiss.
 */

export const QUALITY_CATEGORIES = [
  'answer',
  'ambiguity',
  'formatting',
  'syllabus',
  'other',
] as const;
export const QualityCategorySchema = z.enum(QUALITY_CATEGORIES);
export const QUALITY_SEVERITIES = ['low', 'medium', 'high'] as const;
export const QualitySeveritySchema = z.enum(QUALITY_SEVERITIES);
export const QualityStatusSchema = z.enum(['open', 'fixed', 'dismissed']);

const Id = z.string().min(1).max(64);

export const QualityChapterQuery = z.object({
  chapterId: Id,
  status: QualityStatusSchema.default('open'),
  /** Counts questions checked before this time as unchecked (a run of "check all again"). */
  since: z.coerce.number<number>().int().min(0).optional(),
});
export const QualityFinding = z.object({
  id: z.string(),
  questionId: z.string(),
  questionText: z.string(),
  category: QualityCategorySchema,
  severity: QualitySeveritySchema,
  note: z.string(),
  status: QualityStatusSchema,
  createdAt: z.number(),
});
export type QualityFinding = z.infer<typeof QualityFinding>;
export const QualityChapterResponse = z.object({
  /** Questions in use in the chapter, and how many the AI checked since they last changed. */
  total: z.number(),
  checked: z.number(),
  findings: z.array(QualityFinding),
});

export const QualityRunBody = z.strictObject({
  chapterId: Id,
  /** Questions to review in this call (one AI request). */
  batch: z.number().int().min(1).max(10).default(6),
  /** Review again questions last checked before this time (Unix seconds): "check all again". */
  since: z.number().int().min(0).optional(),
});
export const QualityRunResponse = z.object({
  checked: z.number(),
  found: z.number(),
  remaining: z.number(),
});

export const FindingParams = z.object({ findingId: Id });
export const ResolveFindingBody = z.strictObject({
  status: z.enum(['fixed', 'dismissed', 'open']),
});
const Ok = z.object({ ok: z.literal(true) });
export const QualityQuestionParams = z.object({ questionId: Id });
/** The whole question, for the editor opened from a finding. */
export const QualityQuestionResponse = z.object({ question: BankQuestion });

const BASE = '/api/admin/quality';

export const qualityRoutes = {
  qualityChapter: {
    method: 'GET',
    path: `${BASE}/findings`,
    query: QualityChapterQuery,
    response: QualityChapterResponse,
  },
  qualityRun: {
    method: 'POST',
    path: `${BASE}/run`,
    body: QualityRunBody,
    response: QualityRunResponse,
  },
  qualityQuestion: {
    method: 'GET',
    path: `${BASE}/questions/:questionId`,
    response: QualityQuestionResponse,
  },
  qualityResolve: {
    method: 'PATCH',
    path: `${BASE}/findings/:findingId`,
    body: ResolveFindingBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
