import * as z from 'zod';

/**
 * The question bank contract. Questions come from the old app unchanged, so
 * their text uses its LaTeX shorthand (render it with @kiwiteach/questions).
 */

/**
 * Each kind as the question store spells it (decision 0028) first, then the
 * older spellings (drafts, references); the API answers with one name each.
 */
export const QUESTION_KINDS = {
  mcq: ['mcq_single', 'mcq'],
  assertion: ['assertion_reason', 'reasoning'],
  matching: ['match', 'matching'],
  statements: ['statement', 'statement_based', 'statements'],
} as const;
export type QuestionKind = keyof typeof QUESTION_KINDS | 'other';
export const QuestionKindSchema = z.enum(['mcq', 'assertion', 'matching', 'statements', 'other']);

export function questionKind(raw: string | null): QuestionKind {
  for (const [kind, spellings] of Object.entries(QUESTION_KINDS)) {
    if ((spellings as readonly string[]).includes(raw ?? '')) return kind as QuestionKind;
  }
  return 'other';
}

/** Who a bank question was written for: NEET repeaters, or the regular +1/+2 batch. */
export const STUDENT_BATCHES = ['repeater', 'regular'] as const;
export const StudentBatchSchema = z.enum(STUDENT_BATCHES);

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const;
export const DifficultySchema = z.enum(DIFFICULTIES);

export const BankCollection = z.object({ id: z.string(), name: z.string() });

export const BankChapter = z.object({
  id: z.string(),
  collectionId: z.string(),
  name: z.string(),
  className: z.string().nullable(),
  subjectName: z.string().nullable(),
  chapterNumber: z.number().nullable(),
  questionCount: z.number(),
});

export const BankChaptersResponse = z.object({
  collections: z.array(BankCollection),
  chapters: z.array(BankChapter),
});

/** Where a question's pictures are: in the question itself, only in its options, or nowhere. */
export const QUESTION_VISUALS = ['figure', 'options', 'text'] as const;
export type QuestionVisual = (typeof QUESTION_VISUALS)[number];

export const BankQuestionsQuery = z.object({
  chapterId: z.string().min(1).max(64),
  difficulty: DifficultySchema.optional(),
  kind: QuestionKindSchema.exclude(['other']).optional(),
  /** Only questions with a figure or picture options. */
  figure: z.stringbool().optional(),
  /** Only questions with a figure, with pictures only in the options, or with text only. */
  visual: z.enum(QUESTION_VISUALS).optional(),
  /** Words in the question text. */
  q: z.string().trim().min(2).max(100).optional(),
  /** Only questions with this topic tag. */
  topic: z.string().min(1).max(200).optional(),
  /** Only the repeater (NEET) or regular (+1/+2) batch's questions. */
  batch: z.enum(STUDENT_BATCHES).optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

const ImageMap = z.record(z.string(), z.string());

export const BankQuestion = z.object({
  id: z.string(),
  chapterId: z.string(),
  kind: QuestionKindSchema,
  difficulty: z.string().nullable(),
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string().nullable(),
  topicTag: z.string().nullable(),
  figureUrl: z.string().nullable(),
  stemImageUrls: ImageMap,
  optionImageUrls: ImageMap,
  figureLayout: z.string(),
  columnA: z.array(z.string()).nullable(),
  columnB: z.array(z.string()).nullable(),
  /** On a topic the exam's syllabus no longer has. */
  oldSyllabus: z.boolean().optional(),
});
export type BankQuestion = z.infer<typeof BankQuestion>;

export const BankQuestionsResponse = z.object({
  questions: z.array(BankQuestion),
  /** What this school has reported, by question id ("out_of_syllabus", "incorrect_figure"). */
  reports: z.record(z.string(), z.array(z.string())),
  /** Questions matching the filters, across all pages. */
  total: z.number(),
  nextCursor: z.string().nullable(),
  /** Questions on this page that one of the school's class tests already uses. */
  used: z.array(z.string()).default([]),
  /** How many times the school used each question on this page (tests, exams, papers). */
  usedCounts: z.record(z.string(), z.number()).default({}),
});
