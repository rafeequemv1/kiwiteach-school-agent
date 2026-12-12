import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * What the AI chat makes and keeps: charts drawn from the school's own data
 * (the make_chart tool), and saved outputs (slide decks, mind maps, charts)
 * that a teacher can open again, and edit, after a reload.
 */

const Ok = z.object({ ok: z.literal(true) });

export const CHART_TYPES = ['bar', 'line', 'pie'] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export const MAX_CHART_POINTS = 30;

/** A chart, ready to draw: labels along one axis and up to three series of numbers. */
export const ChartSpec = z.object({
  title: z.string().min(1).max(120),
  type: z.enum(CHART_TYPES),
  labels: z.array(z.string().max(60)).max(MAX_CHART_POINTS),
  series: z
    .array(
      z.object({
        label: z.string().max(60),
        data: z.array(z.number().nullable()).max(MAX_CHART_POINTS),
      }),
    )
    .min(1)
    .max(3),
  /** Shown after values, e.g. "%". */
  unit: z.string().max(16).nullable(),
});
export type ChartSpec = z.infer<typeof ChartSpec>;

export const SAVED_KINDS = ['slides', 'mindmap', 'chart'] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];

/** Longest saved body, in characters (a deck's source or a chart's JSON). */
export const MAX_SAVED_BODY = 200_000;

export const SavedOutputSummary = z.object({
  id: z.uuid(),
  kind: z.enum(SAVED_KINDS),
  title: z.string(),
  chatId: z.string().nullable(),
  bytes: z.number().int(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type SavedOutputSummary = z.infer<typeof SavedOutputSummary>;

export const SavedOutput = SavedOutputSummary.extend({ body: z.string() });
export type SavedOutput = z.infer<typeof SavedOutput>;

export const SavedOutputParams = z.object({ schoolId: z.uuid(), outputId: z.uuid() });

export const SaveOutputBody = z.strictObject({
  kind: z.enum(SAVED_KINDS),
  title: z.string().trim().min(1).max(200),
  body: z.string().min(1).max(MAX_SAVED_BODY),
  chatId: z.uuid().nullable().optional(),
});

export const UpdateOutputBody = z
  .strictObject({
    title: z.string().trim().min(1).max(200).optional(),
    body: z.string().min(1).max(MAX_SAVED_BODY).optional(),
  })
  .refine((b) => b.title !== undefined || b.body !== undefined, { message: 'nothing to change' });

/** Saving a body this long sends it past the usual request limit (see app.ts). */
export const SAVED_OUTPUTS_PATH = '/api/schools/:schoolId/ai/outputs';

export const aiOutputRoutes = {
  savedOutputs: {
    method: 'GET',
    path: SAVED_OUTPUTS_PATH,
    response: z.object({ outputs: z.array(SavedOutputSummary) }),
  },
  savedOutput: {
    method: 'GET',
    path: '/api/schools/:schoolId/ai/outputs/:outputId',
    response: z.object({ output: SavedOutput }),
  },
  createSavedOutput: {
    method: 'POST',
    path: SAVED_OUTPUTS_PATH,
    body: SaveOutputBody,
    response: z.object({ output: SavedOutputSummary }),
  },
  updateSavedOutput: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/ai/outputs/:outputId',
    body: UpdateOutputBody,
    response: z.object({ output: SavedOutputSummary }),
  },
  deleteSavedOutput: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/ai/outputs/:outputId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
