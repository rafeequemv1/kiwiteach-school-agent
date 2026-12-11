import * as z from 'zod';
import type { RouteSpec } from './contract';
import { BankQuestion, DifficultySchema } from './question-bank';

/**
 * Content tools for KiwiTeach operators (decision 0016): bulk import into a
 * collection, retiring and restoring questions, the duplicate finder and AI
 * suggestions in the question editor. Past-year questions and the syllabus
 * are in content-admin.ts.
 */

/**
 * The stem as compared for duplicates: letters and digits only, lowercased,
 * without HTML tags or LaTeX formatting commands, so "$18\,\text{g}$" and
 * "18 g" compare equal.
 */
export function normaliseStem(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .replace(/\\(?:text|mathrm|mathbf|mathit|ce|left|right|displaystyle|quad|,|;|!)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/** A 53-bit hash (cyrb53) as 14 hex digits: stable, fast, the same in the browser and the Worker. */
function hash53(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** What question_bank_neet.stem_hash holds for a question text. */
export function stemHash(questionText: string): string {
  return hash53(normaliseStem(questionText));
}

/** Options compared for duplicates, in order. */
export function optionsKey(options: readonly string[]): string {
  return options.map(normaliseStem).join('|');
}

/** Question types an import may name, and how the bank spells them. */
export const IMPORT_TYPES = {
  mcq: 'mcq',
  assertion: 'assertion_reason',
  statements: 'statement_based',
  matching: 'match',
} as const;
export const ImportType = z.enum(['mcq', 'assertion', 'statements', 'matching']);

/** Rows per import request: the API's 64 KB body limit and D1's batch size. */
export const IMPORT_MAX_ROWS = 50;
/** Bytes per import request, under the 64 KB body limit. */
export const IMPORT_MAX_BYTES = 48_000;

const Id = z.string().min(1).max(64);
const HttpsUrl = z.url({ protocol: /^https$/ }).max(2000);

export const ImportRow = z
  .strictObject({
    chapterId: Id,
    questionText: z.string().trim().min(1).max(20_000),
    options: z.array(z.string().trim().min(1).max(5_000)).min(2).max(6),
    correctIndex: z.number().int().min(0).max(5),
    explanation: z.string().trim().max(20_000).default(''),
    difficulty: DifficultySchema.nullable().default(null),
    type: ImportType.default('mcq'),
    topic: z.string().trim().max(200).default(''),
    /** Year or source ("NEET 2019"), kept in the question's tags. */
    source: z.string().trim().max(120).default(''),
    figureUrl: HttpsUrl.nullable().default(null),
  })
  .refine((r) => r.correctIndex < r.options.length, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });
export type ImportRow = z.input<typeof ImportRow>;

export const IMPORT_FORMATS = ['csv', 'xlsx', 'docx', 'text'] as const;

export const ImportBody = z.strictObject({
  kbId: Id,
  format: z.enum(IMPORT_FORMATS),
  rows: z.array(ImportRow).min(1).max(IMPORT_MAX_ROWS),
});
export const ImportResponse = z.object({
  inserted: z.number(),
  /** Rows whose stem is already in the collection (or twice in this request): not added. */
  skippedDuplicates: z.number(),
});

export const ImportCheckBody = z.strictObject({
  kbId: Id,
  hashes: z.array(z.string().min(8).max(32)).max(500),
});
export const ImportCheckResponse = z.object({ existing: z.array(z.string()) });

export const RETIRE_REASONS = ['wrong', 'duplicate', 'out_of_syllabus', 'other'] as const;
export const RetireReason = z.enum(RETIRE_REASONS);

export const RetireBody = z.strictObject({
  questionIds: z.array(Id).min(1).max(200),
  reason: RetireReason,
  /** For duplicates: the question that is kept. */
  duplicateOf: Id.optional(),
});
export const RetireResponse = z.object({ retired: z.number() });
export const RestoreBody = z.strictObject({ questionIds: z.array(Id).min(1).max(200) });
export const RestoreResponse = z.object({ restored: z.number() });

export const ContentQuestion = BankQuestion.extend({ chapterName: z.string().nullable() });

export const RetiredQuery = z.object({
  kbId: Id.optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});
export const RetiredQuestion = ContentQuestion.extend({
  retiredAt: z.number(),
  reason: RetireReason.nullable(),
  duplicateOf: z.string().nullable(),
});
export const RetiredResponse = z.object({
  questions: z.array(RetiredQuestion),
  total: z.number(),
  nextCursor: z.string().nullable(),
});

export const KbQuery = z.object({ kbId: Id });
export const IndexBody = z.strictObject({ kbId: Id });
export const DuplicateGroup = z.object({
  hash: z.string(),
  /** Every question in the group has the same options too. */
  sameOptions: z.boolean(),
  questions: z.array(ContentQuestion.extend({ reviewed: z.boolean() })),
});
export const DuplicatesResponse = z.object({
  groups: z.array(DuplicateGroup),
  /** Questions in the collection whose stem hash is not computed yet. */
  unindexed: z.number(),
});
export const IndexHashesResponse = z.object({ indexed: z.number(), remaining: z.number() });

export const SuggestParams = z.object({ questionId: Id });
export const SuggestBody = z.strictObject({ kind: z.enum(['explanation', 'meta']) });
/** Suggestions only: nothing is saved until the operator accepts and saves. */
export const SuggestResponse = z.object({
  explanation: z.string().nullable(),
  difficulty: DifficultySchema.nullable(),
  topic: z.string().nullable(),
});

const BASE = '/api/admin/content';

export const contentToolRoutes = {
  contentImportCheck: {
    method: 'POST',
    path: `${BASE}/import/check`,
    body: ImportCheckBody,
    response: ImportCheckResponse,
  },
  contentImport: {
    method: 'POST',
    path: `${BASE}/import`,
    body: ImportBody,
    response: ImportResponse,
  },
  retireQuestions: {
    method: 'POST',
    path: `${BASE}/retire`,
    body: RetireBody,
    response: RetireResponse,
  },
  restoreQuestions: {
    method: 'POST',
    path: `${BASE}/restore`,
    body: RestoreBody,
    response: RestoreResponse,
  },
  retiredQuestions: {
    method: 'GET',
    path: `${BASE}/retired`,
    query: RetiredQuery,
    response: RetiredResponse,
  },
  duplicateQuestions: {
    method: 'GET',
    path: `${BASE}/duplicates`,
    query: KbQuery,
    response: DuplicatesResponse,
  },
  indexStemHashes: {
    method: 'POST',
    path: `${BASE}/duplicates/index`,
    body: IndexBody,
    response: IndexHashesResponse,
  },
  suggestForQuestion: {
    method: 'POST',
    path: `${BASE}/questions/:questionId/suggest`,
    body: SuggestBody,
    response: SuggestResponse,
  },
} as const satisfies Record<string, RouteSpec>;
