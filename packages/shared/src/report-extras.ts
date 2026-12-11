import * as z from 'zod';
import type { RouteSpec } from './contract';
import { PracticeSummary } from './practice';

/** A student's report card beyond online tests: self-practice and the teacher's note for parents. */

export const REPORT_NOTE_MAX = 4000;

export const PracticeReport = z.object({
  sets: z.number(),
  questions: z.number(),
  correct: z.number(),
  wrong: z.number(),
  /** The latest sets, newest first. */
  recent: z.array(PracticeSummary),
});
export type PracticeReport = z.infer<typeof PracticeReport>;

export const ReportNote = z.object({
  body: z.string(),
  updatedAt: z.number(),
  updatedBy: z.string().nullable(),
});
export type ReportNote = z.infer<typeof ReportNote>;

export const ReportNoteBody = z.strictObject({ body: z.string().trim().max(REPORT_NOTE_MAX) });
export const ReportNoteResponse = z.object({ note: ReportNote.nullable() });

export const reportExtraRoutes = {
  saveReportNote: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/reports/students/:studentId/note',
    body: ReportNoteBody,
    response: ReportNoteResponse,
  },
} as const satisfies Record<string, RouteSpec>;
