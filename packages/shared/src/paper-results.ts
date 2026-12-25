import * as z from 'zod';
import { TestParams } from './class-tests';
import type { RouteSpec } from './contract';
import { ANSWERS_PATTERN, MAX_ANSWERS } from './paper-grading';
import { SetCodeSchema } from './paper-print';

/**
 * Results of a printed class test (decision 0020): sheets read from a
 * spreadsheet or scanned in the browser, graded with their set's key and the
 * test's marking, and matched to the roster by roll number.
 */

/** Most sheets one upload may carry. */
export const MAX_RESULT_ROWS = 500;
const Ok = z.object({ ok: z.literal(true) });

const Mark = z.number().min(-20).max(20);
export const MarkingSchema = z.object({ correct: Mark, wrong: Mark, blank: Mark });

export const ResultSourceSchema = z.enum(['csv', 'scan', 'manual']);
export const SheetAnswers = z.string().max(MAX_ANSWERS).regex(ANSWERS_PATTERN);

export const ResultParams = TestParams.extend({ resultId: z.uuid() });

export const PaperResult = z.object({
  id: z.string(),
  /** The roster entry; null until matched. */
  studentId: z.string().nullable(),
  studentName: z.string().nullable(),
  /** The roll number as read from the sheet or file. */
  rollNumber: z.string(),
  setCode: SetCodeSchema.nullable(),
  answers: z.string(),
  source: ResultSourceSchema,
  score: z.number(),
  maxScore: z.number(),
  correct: z.number(),
  wrong: z.number(),
  blank: z.number(),
  multi: z.number(),
  updatedAt: z.number(),
});
export type PaperResult = z.infer<typeof PaperResult>;

export const QuestionStatSchema = z.object({
  questionId: z.string(),
  number: z.number(),
  correctIndex: z.number().nullable(),
  correct: z.number(),
  wrong: z.number(),
  blank: z.number(),
  multi: z.number(),
  picks: z.array(z.number()),
});

export const PaperResultsResponse = z.object({
  test: z.object({
    id: z.string(),
    name: z.string(),
    questionCount: z.number(),
    /** Numbers of the questions left out of the marks: a sheet has no place for their answers. */
    unmarked: z.array(z.number()).default([]),
    /** Sets the test has; empty when it prints in its own order only. */
    sets: z.array(SetCodeSchema),
  }),
  /** The class whose roll numbers sheets are matched with; null for the whole school. */
  classId: z.string().nullable(),
  marking: MarkingSchema,
  results: z.array(PaperResult),
  stats: z.array(QuestionStatSchema),
});
export type PaperResultsResponse = z.infer<typeof PaperResultsResponse>;

export const ResultSettingsBody = z.strictObject({
  classId: z.uuid().nullable(),
  marking: MarkingSchema,
});

export const ResultRow = z.strictObject({
  rollNumber: z.string().trim().min(1).max(40),
  /** Missing: set A, the test's own order. */
  setCode: SetCodeSchema.nullable(),
  answers: SheetAnswers,
});
export type ResultRow = z.infer<typeof ResultRow>;

export const SaveResultsBody = z.strictObject({
  source: ResultSourceSchema.exclude(['manual']),
  rows: z.array(ResultRow).min(1).max(MAX_RESULT_ROWS),
});
export const SaveResultsResponse = z.object({
  saved: z.number(),
  matched: z.number(),
  unmatched: z.number(),
  /** Rows not saved: their 1-based place in the upload and why. */
  errors: z.array(z.object({ row: z.number(), code: z.enum(['set_unknown', 'answers_too_long']) })),
});
export type SaveResultsResponse = z.infer<typeof SaveResultsResponse>;

export const EditResultBody = z.strictObject({
  studentId: z.uuid().nullable().optional(),
  setCode: SetCodeSchema.nullable().optional(),
  answers: SheetAnswers.optional(),
});

export const paperResultRoutes = {
  paperResults: {
    method: 'GET',
    path: '/api/schools/:schoolId/tests/:testId/results',
    response: PaperResultsResponse,
  },
  setResultSettings: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/tests/:testId/results/settings',
    body: ResultSettingsBody,
    response: PaperResultsResponse,
  },
  saveResults: {
    method: 'POST',
    path: '/api/schools/:schoolId/tests/:testId/results',
    body: SaveResultsBody,
    response: SaveResultsResponse,
  },
  editResult: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/tests/:testId/results/:resultId',
    body: EditResultBody,
    response: z.object({ result: PaperResult }),
  },
  deleteResult: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/tests/:testId/results/:resultId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
