import * as z from 'zod';
import { ImportType } from './content-tools';
import type { RouteSpec } from './contract';
import { DifficultySchema } from './question-bank';

/**
 * Reference questions (decision 0023): the operators' bank of source-paper
 * questions. Imported from Mathpix exports and paper HTML, browsed and tagged
 * by exam, year and chapter, and promoted one at a time into the question
 * bank, where they wait for review.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);
const HttpsUrl = z.url({ protocol: /^https$/ }).max(2000);
const Text = (max: number) => z.string().trim().max(max);

export const REF_IMPORT_FORMATS = [
  'mathpix-html',
  'markdown',
  'paper-html',
  'text',
  'draft',
] as const;
export const RefImportFormat = z.enum(REF_IMPORT_FORMATS);

export const RefQuestion = z.object({
  id: z.string(),
  kbId: z.string().nullable(),
  chapterId: z.string().nullable(),
  chapterName: z.string().nullable(),
  subjectName: z.string().nullable(),
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string().nullable(),
  type: ImportType,
  difficulty: DifficultySchema.nullable(),
  topic: z.string().nullable(),
  exam: z.string().nullable(),
  year: z.number().nullable(),
  paperCode: z.string().nullable(),
  sourceNumber: z.string().nullable(),
  sourceName: z.string().nullable(),
  imageUrl: z.string().nullable(),
  promotedQuestionId: z.string().nullable(),
  createdAt: z.number(),
});
export type RefQuestion = z.infer<typeof RefQuestion>;

export const RefListQuery = z.object({
  exam: Text(80).optional(),
  year: z.coerce.number<number>().int().min(1980).max(2100).optional(),
  subject: Text(80).optional(),
  chapterId: Id.optional(),
  search: Text(100).optional(),
  status: z.enum(['all', 'promoted', 'not_promoted']).default('all'),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});
export const RefListResponse = z.object({
  questions: z.array(RefQuestion),
  total: z.number(),
  nextCursor: z.string().nullable(),
});
export const RefFacetsResponse = z.object({
  exams: z.array(z.object({ name: z.string(), count: z.number() })),
  years: z.array(z.object({ year: z.number(), count: z.number() })),
  subjects: z.array(z.object({ name: z.string(), count: z.number() })),
});

const answerInRange = <T extends { correctIndex?: number | null; options?: string[] }>(r: T) =>
  r.correctIndex === null ||
  r.correctIndex === undefined ||
  r.options === undefined ||
  r.correctIndex < r.options.length;

/** One question as read from a paper; options and answer may be missing. */
export const RefImportRow = z
  .strictObject({
    questionText: z.string().trim().min(1).max(20_000),
    options: z.array(z.string().trim().min(1).max(5_000)).max(6).default([]),
    correctIndex: z.number().int().min(0).max(5).nullable().default(null),
    explanation: Text(20_000).default(''),
    difficulty: DifficultySchema.nullable().default(null),
    type: ImportType.default('mcq'),
    topic: Text(200).default(''),
    /** The question's number in the paper ("12", "4a"). */
    sourceNumber: Text(20).default(''),
    imageUrl: HttpsUrl.nullable().default(null),
  })
  .refine(answerInRange, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });
export type RefImportRow = z.input<typeof RefImportRow>;

/** The paper's details, the same for every row of the file. */
export const RefPaperFields = z.strictObject({
  exam: Text(80).default(''),
  year: z.number().int().min(1980).max(2100).nullable().default(null),
  paperCode: Text(40).default(''),
  subjectName: Text(80).default(''),
  /** Chapter of the knowledge base, for every row (optional). */
  chapterId: Id.nullable().default(null),
});

export const RefImportBody = z.strictObject({
  format: RefImportFormat,
  sourceName: Text(200).default(''),
  paper: RefPaperFields,
  rows: z.array(RefImportRow).min(1).max(50),
});
export const RefImportResponse = z.object({
  inserted: z.number(),
  /** Stems already in the reference bank (or twice in this request). */
  skippedDuplicates: z.number(),
  ids: z.array(z.string()),
});

export const RefParams = z.object({ refId: Id });
export const RefEditBody = z
  .strictObject({
    questionText: z.string().trim().min(1).max(20_000).optional(),
    options: z.array(z.string().trim().min(1).max(5_000)).max(6).optional(),
    correctIndex: z.number().int().min(0).max(5).nullable().optional(),
    explanation: Text(20_000).optional(),
    difficulty: DifficultySchema.nullable().optional(),
    type: ImportType.optional(),
    topic: Text(200).optional(),
    exam: Text(80).optional(),
    year: z.number().int().min(1980).max(2100).nullable().optional(),
    paperCode: Text(40).optional(),
    subjectName: Text(80).optional(),
    chapterId: Id.nullable().optional(),
    imageUrl: HttpsUrl.nullable().optional(),
  })
  .refine(answerInRange, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });
export const RefResponse = z.object({ question: RefQuestion });

export const RefPromoteBody = z.strictObject({ chapterId: Id });
export const RefPromoteResponse = z.object({ questionId: z.string() });

/** A Workers AI draft of a similar question: shown in the editor, never saved by the API. */
export const RefDraft = z.object({
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string(),
});
export const RefDraftResponse = z.object({ draft: RefDraft });

const BASE = '/api/admin/references';

export const referenceRoutes = {
  refList: { method: 'GET', path: BASE, query: RefListQuery, response: RefListResponse },
  refFacets: { method: 'GET', path: `${BASE}/facets`, response: RefFacetsResponse },
  refImport: {
    method: 'POST',
    path: `${BASE}/import`,
    body: RefImportBody,
    response: RefImportResponse,
  },
  refEdit: { method: 'PATCH', path: `${BASE}/:refId`, body: RefEditBody, response: RefResponse },
  refDelete: { method: 'DELETE', path: `${BASE}/:refId`, response: Ok },
  refPromote: {
    method: 'POST',
    path: `${BASE}/:refId/promote`,
    body: RefPromoteBody,
    response: RefPromoteResponse,
  },
  refDraftSimilar: {
    method: 'POST',
    path: `${BASE}/:refId/draft-similar`,
    response: RefDraftResponse,
  },
} as const satisfies Record<string, RouteSpec>;
