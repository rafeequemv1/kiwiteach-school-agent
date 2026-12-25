import * as z from 'zod';
import { PaperKindSchema, TestQuestion, WrittenTestQuestion } from './class-tests';
import type { RouteSpec } from './contract';

/**
 * Printing a class test (decision 0007): the paper's layout (saved per test,
 * with the school's default), the school's branding on papers, and paper sets
 * A to D with their own question and option order.
 */

export const PAPER_FONTS = ['times', 'helvetica', 'computer-modern', 'georgia', 'lato'] as const;
export const PAPER_SIZES = ['a4', 'letter'] as const;
export const PAPER_NUMBERING = ['dot', 'q', 'paren'] as const;
export const PAPER_SECTIONS = ['none', 'subject', 'chapter'] as const;
export const SET_CODES = ['A', 'B', 'C', 'D'] as const;
export const SetCodeSchema = z.enum(SET_CODES);
export type SetCode = z.infer<typeof SetCodeSchema>;

export const FIGURE_SIZES = ['small', 'medium', 'large'] as const;
export const FigureSizeSchema = z.enum(FIGURE_SIZES);
export type FigureSize = z.infer<typeof FigureSizeSchema>;

/** The old app's cover-page instructions for a multiple-choice paper. */
export const DEFAULT_INSTRUCTIONS = [
  'Use a blue or black ballpoint pen only for filling the OMR answer sheet.',
  'Each question carries the marks shown. Marks may be deducted for wrong answers.',
  'If more than one option is marked for a question, it will be treated as incorrect.',
  'Do not fold, tear, overwrite, or make stray marks on the answer sheet.',
  'Rough work should be done only in the space provided in the test booklet.',
  'Calculators, phones and any communication devices are prohibited.',
  'Fill all required details carefully before starting the paper.',
  'Hand over the answer sheet to the invigilator before leaving the room.',
].join('\n');

const text = (max: number) => z.string().trim().max(max).default('');

/** Every field has a default, so a layout saved before a field existed still reads. */
export const PaperLayout = z.object({
  paperSize: z.enum(PAPER_SIZES).default('a4'),
  font: z.enum(PAPER_FONTS).default('times'),
  /** Points. */
  fontSize: z.number().int().min(8).max(16).default(11),
  /**
   * Multiple-choice papers print in two columns with a rule between them, as
   * the old app's paper did (layout_config columnCount 2). A saved layout
   * keeps the column count it was saved with; written papers use one.
   */
  columns: z.union([z.literal(1), z.literal(2)]).default(2),
  /** Millimetres. */
  marginX: z.number().int().min(5).max(30).default(12),
  marginY: z.number().int().min(5).max(30).default(12),
  lineHeight: z.number().min(1).max(2.5).default(1.35),
  numbering: z.enum(PAPER_NUMBERING).default('dot'),
  showMarks: z.boolean().default(false),
  marksPerQuestion: z.number().int().min(1).max(20).default(4),
  sections: z.enum(PAPER_SECTIONS).default('none'),
  coverPage: z.boolean().default(false),
  instructions: z.string().max(4000).default(DEFAULT_INSTRUCTIONS),
  /** Header fields; an empty exam name prints the test's name, empty max marks are counted. */
  examName: text(200),
  className: text(100),
  date: text(60),
  duration: text(60),
  maxMarks: text(20),
  pageNumbers: z.boolean().default(true),
  answerKey: z.boolean().default(true),
  explanations: z.boolean().default(true),
  omrSheet: z.boolean().default(false),
  /** Per-question details printed beside each question (the old paper tools). */
  showTopic: z.boolean().default(false),
  showChapter: z.boolean().default(false),
  showDifficulty: z.boolean().default(false),
  showTime: z.boolean().default(false),
  showRating: z.boolean().default(false),
  /** The chapters the paper covers, listed on the cover page. */
  coverChapters: z.boolean().default(false),
  /** The original figure from the source book, where the question has one. */
  sourceFigure: z.boolean().default(false),
  /** Blank lines for the answer under questions without options. */
  answerLines: z.number().int().min(0).max(20).default(4),
  /** The options under each question. */
  showChoices: z.boolean().default(true),
  /** Figures a teacher made smaller or larger, by question id; the rest are medium. */
  figureSizes: z.record(z.string().max(64), FigureSizeSchema).default({}),
  /** Questions in a grid of boxes instead of running text. */
  gridView: z.boolean().default(false),
});
export type PaperLayout = z.infer<typeof PaperLayout>;
export const DEFAULT_PAPER_LAYOUT: PaperLayout = PaperLayout.parse({});

/** How the school's logo and footer appear on printed papers. */
export const PaperBranding = z.object({
  footerText: text(200),
  watermark: z.boolean().default(false),
  onTest: z.boolean().default(true),
  onKey: z.boolean().default(true),
  onOmr: z.boolean().default(true),
});
export type PaperBranding = z.infer<typeof PaperBranding>;
export const DEFAULT_PAPER_BRANDING: PaperBranding = PaperBranding.parse({});

export const PaperSettings = z.object({
  branding: PaperBranding,
  /** The school's default layout for tests that have none of their own. */
  defaults: PaperLayout,
});
export const PaperSettingsBody = z.strictObject({
  branding: PaperBranding.optional(),
  defaults: PaperLayout.optional(),
});

/** One paper set: the order of the test's question ids, and option orders for shuffled ones. */
export const PaperVariant = z.object({
  setCode: SetCodeSchema,
  shuffleOptions: z.boolean(),
  questionOrder: z.array(z.string()),
  /** Question id to option order: position on this set's paper -> original option index. */
  optionOrders: z.record(z.string(), z.array(z.number().int().min(0))),
});
export type PaperVariant = z.infer<typeof PaperVariant>;

export const PrintQuestion = TestQuestion.extend({ subjectName: z.string().nullable() });

/** Bank details printed only when the layout asks for them (time in seconds, rating 1-5). */
export const PrintQuestionMeta = z.object({
  timeToSolve: z.number().nullable(),
  qualityRating: z.number().nullable(),
  sourceFigureUrl: z.string().nullable(),
});
export type PrintQuestionMeta = z.infer<typeof PrintQuestionMeta>;
export type PrintQuestion = z.infer<typeof PrintQuestion>;

export const PaperResponse = z.object({
  test: z.object({
    id: z.string(),
    name: z.string(),
    questions: z.array(PrintQuestion),
    /** A written paper prints on the written paper's pages (written-tests.ts). */
    paperKind: PaperKindSchema.default('mcq'),
    subject: z.string().nullable().default(null),
    written: z.array(WrittenTestQuestion).default([]),
  }),
  schoolName: z.string(),
  logoVersion: z.string().nullable(),
  /** This test's own layout, or the school's default when it has none. */
  layout: PaperLayout,
  layoutSaved: z.boolean(),
  branding: PaperBranding,
  /** The signed-in member may change the school's branding and default layout. */
  canSetDefaults: z.boolean(),
  /** Empty: one paper in the test's own order. */
  variants: z.array(PaperVariant),
  /** By question id; own questions have none. */
  questionMeta: z.record(z.string(), PrintQuestionMeta).default({}),
});

export const PaperLayoutBody = z.strictObject({ layout: PaperLayout });
export const PaperVariantsBody = z.strictObject({
  /** How many sets, A first; A keeps the test's own order. */
  sets: z.number().int().min(2).max(SET_CODES.length),
  shuffleOptions: z.boolean().default(false),
});
export const PaperVariantsResponse = z.object({ variants: z.array(PaperVariant) });

const Ok = z.object({ ok: z.literal(true) });

export const paperPrintRoutes = {
  paperSettings: {
    method: 'GET',
    path: '/api/schools/:schoolId/paper-settings',
    response: PaperSettings,
  },
  setPaperSettings: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/paper-settings',
    body: PaperSettingsBody,
    response: PaperSettings,
  },
  testPaper: {
    method: 'GET',
    path: '/api/schools/:schoolId/tests/:testId/paper',
    response: PaperResponse,
  },
  setPaperLayout: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/tests/:testId/paper/layout',
    body: PaperLayoutBody,
    response: z.object({ layout: PaperLayout }),
  },
  makePaperVariants: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/paper/variants',
    body: PaperVariantsBody,
    response: PaperVariantsResponse,
  },
  clearPaperVariants: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/tests/:testId/paper/variants',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
