import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * The question store (decision 0028): one table of questions for every exam
 * and source, exams, real papers and their numbered questions. Operators
 * import papers or question sets as JSON; text is content format "latex"
 * (plain text with $…$ / $$…$$ maths and \ce{…} chemistry).
 */

export const QUESTION_SOURCES = ['pyq', 'kiwiteach', 'ai', 'reference', 'import'] as const;
export const QUESTION_TYPES = [
  'mcq_single',
  'mcq_multi',
  'numeric',
  'assertion_reason',
  'match',
  'statement',
] as const;
export const QUESTION_STATUSES = ['draft', 'review', 'verified', 'retired'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Subjects as printed map to one name: Botany and Zoology are biology. */
const SUBJECT_ALIASES: Record<string, string> = {
  botany: 'biology',
  zoology: 'biology',
  bio: 'biology',
  maths: 'mathematics',
  math: 'mathematics',
};

/** "Botany" → "biology", "Political Science" → "political_science". */
export function normalizeSubject(name: string): string {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return SUBJECT_ALIASES[key] ?? (key || 'other');
}

const ExamSlug = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{2,40}$/, 'An exam slug such as "neet" or "jee-main".');
const Text = (max: number) => z.string().trim().max(max);
/** An R2 key in the FILES bucket ("pyq-images/neet/2024/q12.png"), not a full address. */
export const ImageKey = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .transform((k) => k.replace(/^\/?files\//, ''))
  .refine((k) => !/^[a-z]+:\/\//i.test(k) && !k.startsWith('/') && !k.includes('..'), {
    message: 'An R2 key, not an address.',
  });

export const QuestionOption = z.union([
  Text(5_000).min(1),
  z.strictObject({
    label: Text(8).optional(),
    text: Text(5_000),
    imageKey: ImageKey.optional(),
  }),
]);

export const QuestionAnswer = z.union([
  z.strictObject({
    index: z.number().int().min(0).max(9),
    /** Matching questions: the correct pairs, {"A": "2", "B": "1"}. */
    matches: z.record(z.string().max(8), z.string().max(8)).optional(),
  }),
  z.strictObject({ indices: z.array(z.number().int().min(0).max(9)).min(1).max(10) }),
  z.strictObject({ value: z.number(), tolerance: z.number().min(0).optional() }),
]);
export type QuestionAnswer = z.infer<typeof QuestionAnswer>;

export const QuestionImportItem = z
  .strictObject({
    /** Its number in the paper (required with a paper). */
    number: z.number().int().min(1).max(1000).optional(),
    /** The part as printed: Physics, Botany, Section B. */
    section: Text(80).optional(),
    subject: Text(40).min(1),
    /** A chapter of the exam's syllabus, by name. */
    chapter: Text(200).optional(),
    topic: Text(200).optional(),
    classLevel: Text(20).optional(),
    type: z.enum(QUESTION_TYPES).default('mcq_single'),
    stem: Text(20_000).min(1),
    options: z.array(QuestionOption).max(10).default([]),
    answer: QuestionAnswer.nullable().default(null),
    explanation: Text(20_000).optional(),
    images: z.array(ImageKey).max(10).default([]),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
    /** Matching questions: the two lists shown to students. */
    matchColumns: z
      .strictObject({ a: z.array(Text(1_000)).max(12), b: z.array(Text(1_000)).max(12) })
      .optional(),
    visualType: Text(40).optional(),
    /** Seconds a student is expected to need. */
    timeToSolve: z.number().int().min(0).max(36_000).optional(),
    tags: z.array(Text(100).min(1)).max(30).default([]),
    marks: z.number().min(0).max(100).optional(),
    negativeMarks: z.number().min(-100).max(0).optional(),
  })
  .superRefine((q, ctx) => {
    const n = q.options.length;
    const a = q.answer;
    const choice = q.type !== 'numeric';
    if (choice && n < 2) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Give at least two options.' });
    }
    if (!a) return;
    const ok =
      q.type === 'numeric'
        ? 'value' in a
        : q.type === 'mcq_multi'
          ? 'indices' in a && a.indices.every((i) => i < n)
          : 'index' in a && a.index < n;
    if (!ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer'],
        message: 'The answer does not fit the question type or options.',
      });
    }
  });
export type QuestionImportItem = z.output<typeof QuestionImportItem>;

export const QuestionImportPaper = z.strictObject({
  year: z.number().int().min(1900).max(2100),
  session: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{1,40}$/)
    .default('main'),
  paperCode: Text(40).default(''),
  examDate: z.iso.date().optional(),
  language: Text(10).min(2).default('en'),
  durationMinutes: z.number().int().min(1).max(1000).optional(),
  totalMarks: z.number().min(0).optional(),
  markingScheme: z
    .strictObject({ correct: z.number(), wrong: z.number(), unattempted: z.number().default(0) })
    .optional(),
  sourceNote: Text(500).optional(),
  status: z.enum(['draft', 'published']).default('draft'),
});

export const QuestionImportBody = z
  .strictObject({
    exam: ExamSlug,
    /** Other exams the questions also serve (NEET and JEE share chemistry). */
    alsoExams: z.array(ExamSlug).max(10).default([]),
    source: z.enum(QUESTION_SOURCES).optional(),
    paper: QuestionImportPaper.optional(),
    questions: z.array(QuestionImportItem).min(1).max(250),
  })
  .superRefine((b, ctx) => {
    if (!b.paper) return;
    const seen = new Set<number>();
    b.questions.forEach((q, i) => {
      if (q.number === undefined) {
        ctx.addIssue({ code: 'custom', path: ['questions', i, 'number'], message: 'Required.' });
      } else if (seen.has(q.number)) {
        ctx.addIssue({ code: 'custom', path: ['questions', i, 'number'], message: 'Repeated.' });
      } else seen.add(q.number);
    });
  });
export type QuestionImportBody = z.output<typeof QuestionImportBody>;

export const QuestionImportOutcome = z.enum(['created', 'updated', 'unchanged', 'reused']);

export const QuestionImportResponse = z.object({
  paperId: z.string().nullable(),
  counts: z.object({
    created: z.number(),
    updated: z.number(),
    unchanged: z.number(),
    reused: z.number(),
    drafts: z.number(),
  }),
  questions: z.array(
    z.object({
      number: z.number().nullable(),
      id: z.string(),
      outcome: QuestionImportOutcome,
      status: z.enum(QUESTION_STATUSES),
      /** Another question of this exam with the same text and options. */
      duplicateOf: z.string().nullable(),
      /** Maths that KaTeX cannot render; the question is kept as a draft. */
      renderErrors: z.array(z.string()),
      /** Other reasons it stays a draft: no answer, a chapter not in the syllabus. */
      notes: z.array(z.string()),
    }),
  ),
});

export const QuestionRehashBody = z.strictObject({
  exam: ExamSlug.default('neet'),
  limit: z.number().int().min(1).max(500).default(200),
});
export const QuestionRehashResponse = z.object({ hashed: z.number(), remaining: z.number() });

export const StoreExamsResponse = z.object({
  exams: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      conductingBody: z.string().nullable(),
      kbId: z.string().nullable(),
      papers: z.number(),
      questions: z.number(),
    }),
  ),
});

export const QUESTION_IMPORT_PATH = '/api/admin/question-store/import';
/** A paper of 200 questions with explanations fits easily. */
export const QUESTION_IMPORT_MAX_BYTES = 4 * 1024 * 1024;

export const questionStoreRoutes = {
  questionStoreExams: {
    method: 'GET',
    path: '/api/admin/question-store/exams',
    response: StoreExamsResponse,
  },
  questionStoreImport: {
    method: 'POST',
    path: QUESTION_IMPORT_PATH,
    body: QuestionImportBody,
    response: QuestionImportResponse,
  },
  questionStoreRehash: {
    method: 'POST',
    path: '/api/admin/question-store/rehash',
    body: QuestionRehashBody,
    response: QuestionRehashResponse,
  },
} as const satisfies Record<string, RouteSpec>;
