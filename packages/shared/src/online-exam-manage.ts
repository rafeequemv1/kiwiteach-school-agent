import * as z from 'zod';
import type { RouteSpec } from './contract';
import { CreateExamResponse } from './online-exams';

/**
 * Changing a published online exam from the app: its window and duration
 * (the same rules as the AI chat's reschedule tool), its folder in the class
 * test explorer, and a copy with a new code and window.
 */

const Seconds = z.number().int().min(0);
const Duration = z.number().int().min(5).max(300);

export const UpdateExamWindowBody = z
  .strictObject({
    /** Unix seconds. Only before the exam opens and before anyone started it. */
    opensAt: Seconds,
    closesAt: Seconds,
    durationMinutes: Duration.optional(),
  })
  .refine((b) => b.closesAt > b.opensAt, {
    path: ['closesAt'],
    message: 'The exam must close after it opens.',
  });

export const MoveExamBody = z.strictObject({ folderId: z.uuid().nullable() });

export const DuplicateExamBody = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    opensAt: Seconds,
    closesAt: Seconds,
    durationMinutes: Duration.optional(),
    folderId: z.uuid().nullable().optional(),
  })
  .refine((b) => b.closesAt > b.opensAt, {
    path: ['closesAt'],
    message: 'The exam must close after it opens.',
  });

export const onlineExamManageRoutes = {
  updateExamWindow: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/online-exams/:examId',
    body: UpdateExamWindowBody,
    response: CreateExamResponse.pick({ exam: true }),
  },
  moveExam: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/online-exams/:examId/folder',
    body: MoveExamBody,
    response: CreateExamResponse.pick({ exam: true }),
  },
  duplicateExam: {
    method: 'POST',
    path: '/api/schools/:schoolId/online-exams/:examId/duplicate',
    body: DuplicateExamBody,
    response: CreateExamResponse,
  },
} as const satisfies Record<string, RouteSpec>;
