import * as z from 'zod';
import { ImportType } from './content-tools';
import type { RouteSpec } from './contract';
import { DifficultySchema } from './question-bank';

/**
 * AI question generation and AI study notes from a chapter's knowledge
 * (decision 0024). A job generates drafts for one chapter or, as the batch
 * forge, several; drafts wait until an operator approves each into the
 * question bank (where it joins the review queue), regenerates or discards it.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);

/** Questions per chapter, per difficulty, and chapters per job. */
export const GEN_MAX_PER_DIFFICULTY = 30;
export const GEN_MAX_CHAPTERS = 30;

const Count = z.number().int().min(0).max(GEN_MAX_PER_DIFFICULTY);

export const NewGenJobBody = z
  .strictObject({
    kbId: Id,
    chapterIds: z.array(Id).min(1).max(GEN_MAX_CHAPTERS),
    easy: Count,
    medium: Count,
    hard: Count,
    type: ImportType.default('mcq'),
    topic: z.string().trim().max(200).default(''),
    promptSetId: Id.nullable().default(null),
  })
  .refine((b) => b.easy + b.medium + b.hard > 0, {
    message: 'Ask for at least one question.',
    path: ['easy'],
  });

export const GenItem = z.object({
  id: z.string(),
  chapterId: z.string(),
  chapterName: z.string().nullable(),
  planned: z.number(),
  attempted: z.number(),
  produced: z.number(),
  status: z.enum(['pending', 'running', 'done', 'failed']),
  error: z.string().nullable(),
});
export const GenJob = z.object({
  id: z.string(),
  kbId: z.string(),
  type: ImportType,
  easy: z.number(),
  medium: z.number(),
  hard: z.number(),
  topic: z.string().nullable(),
  promptSetId: z.string().nullable(),
  status: z.enum(['running', 'done', 'cancelled']),
  planned: z.number(),
  attempted: z.number(),
  produced: z.number(),
  createdAt: z.number(),
  items: z.array(GenItem),
});
export type GenJob = z.infer<typeof GenJob>;
export const GenJobResponse = z.object({ job: GenJob });
export const GenJobsQuery = z.object({ kbId: Id });
export const GenJobsResponse = z.object({ jobs: z.array(GenJob) });
export const GenJobParams = z.object({ jobId: Id });

export const QuestionDraft = z.object({
  id: z.string(),
  jobId: z.string().nullable(),
  kbId: z.string(),
  chapterId: z.string(),
  chapterName: z.string().nullable(),
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string().nullable(),
  difficulty: DifficultySchema,
  type: ImportType,
  topic: z.string().nullable(),
  promptSetName: z.string().nullable(),
  createdAt: z.number(),
});
export type QuestionDraft = z.infer<typeof QuestionDraft>;
export const DraftsQuery = z.object({
  kbId: Id,
  chapterId: Id.optional(),
  jobId: Id.optional(),
});
export const DraftsResponse = z.object({ drafts: z.array(QuestionDraft), total: z.number() });
export const DraftResponse = z.object({ draft: QuestionDraft });
export const DraftParams = z.object({ draftId: Id });
export const EditDraftBody = z
  .strictObject({
    questionText: z.string().trim().min(1).max(20_000).optional(),
    options: z.array(z.string().trim().min(1).max(5_000)).min(2).max(6).optional(),
    correctIndex: z.number().int().min(0).max(5).nullable().optional(),
    explanation: z.string().trim().max(20_000).optional(),
    difficulty: DifficultySchema.optional(),
    topic: z.string().trim().max(200).optional(),
  })
  .refine(
    (b) =>
      b.correctIndex === undefined ||
      b.correctIndex === null ||
      b.options === undefined ||
      b.correctIndex < b.options.length,
    { message: 'The answer must be one of the options.', path: ['correctIndex'] },
  );
export const DraftBulkBody = z.strictObject({
  ids: z.array(Id).min(1).max(50),
  action: z.enum(['approve', 'discard']),
});
export const DraftBulkResponse = z.object({
  approved: z.number(),
  discarded: z.number(),
  /** Drafts not approved: incomplete or already in the collection. */
  skipped: z.number(),
});
export const DraftApproveResponse = z.object({ questionId: z.string() });

export const NotesBody = z.strictObject({
  title: z.string().trim().max(200).default(''),
  promptSetId: Id.nullable().default(null),
});
export const ChapterNotesParams = z.object({ chapterId: Id });

const BASE = '/api/admin/knowledge';

export const knowledgeGenRoutes = {
  genJobCreate: {
    method: 'POST',
    path: `${BASE}/jobs`,
    body: NewGenJobBody,
    response: GenJobResponse,
  },
  genJobs: { method: 'GET', path: `${BASE}/jobs`, query: GenJobsQuery, response: GenJobsResponse },
  genJob: { method: 'GET', path: `${BASE}/jobs/:jobId`, response: GenJobResponse },
  genJobCancel: { method: 'POST', path: `${BASE}/jobs/:jobId/cancel`, response: GenJobResponse },
  genDrafts: {
    method: 'GET',
    path: `${BASE}/drafts`,
    query: DraftsQuery,
    response: DraftsResponse,
  },
  genDraftEdit: {
    method: 'PATCH',
    path: `${BASE}/drafts/:draftId`,
    body: EditDraftBody,
    response: DraftResponse,
  },
  genDraftDiscard: { method: 'DELETE', path: `${BASE}/drafts/:draftId`, response: Ok },
  genDraftApprove: {
    method: 'POST',
    path: `${BASE}/drafts/:draftId/approve`,
    response: DraftApproveResponse,
  },
  genDraftRegenerate: {
    method: 'POST',
    path: `${BASE}/drafts/:draftId/regenerate`,
    response: DraftResponse,
  },
  genDraftBulk: {
    method: 'POST',
    path: `${BASE}/drafts/bulk`,
    body: DraftBulkBody,
    response: DraftBulkResponse,
  },
  genChapterNotes: {
    method: 'POST',
    path: `${BASE}/chapters/:chapterId/notes`,
    body: NotesBody,
    // The new note, as the study materials list shows it.
    response: z.object({ materialId: z.string() }),
  },
} as const satisfies Record<string, RouteSpec>;
