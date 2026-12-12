import { CHART_TYPES, type ChartSpec, MAX_CHART_POINTS } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { readTool } from './types';

/**
 * make_chart: plots a dataset an analytics tool returned earlier in the same
 * answer (exam_results_over_time, class_averages, …). The numbers come from
 * the database through those tools, never from the model: it can only name a
 * dataset and choose bar, line or pie. The chart goes to the teacher with the
 * answer (with a table view) and is kept in their Saved list.
 */

export const makeChart = readTool({
  name: 'make_chart',
  kind: 'read',
  permission: 'ai.use',
  description:
    'Draws a chart for the teacher from a dataset an analytics tool returned in this answer (its "dataset" id, e.g. "d1"). type: bar, line or pie (optional; each dataset has a sensible default). Use it whenever the teacher asks for a chart, graph or plot; never draw charts in text.',
  parameters: {
    type: 'object',
    properties: {
      dataset: { type: 'string', description: 'e.g. "d1"' },
      type: { type: 'string', enum: [...CHART_TYPES] },
      title: { type: 'string' },
    },
    required: ['dataset'],
  },
  args: z.object({
    dataset: z.string().regex(/^d\d{1,2}$/),
    type: z.enum(CHART_TYPES).optional(),
    title: z.string().trim().min(1).max(120).optional(),
  }),
  async run({ datasets }, args) {
    const d = datasets?.get(args.dataset);
    if (!d) {
      throw new ApiError(
        404,
        'dataset_not_found',
        'No such dataset in this answer: call an analytics tool first.',
      );
    }
    const type = args.type ?? d.defaultType;
    const n = Math.min(d.labels.length, MAX_CHART_POINTS);
    const chart: ChartSpec = {
      title: (args.title ?? d.title).slice(0, 120),
      type,
      labels: d.labels.slice(0, n).map((l) => l.slice(0, 60)),
      series: (type === 'pie' ? d.series.slice(0, 1) : d.series.slice(0, 3)).map((s) => ({
        label: s.label.slice(0, 60),
        data: s.data.slice(0, n),
      })),
      unit: d.unit,
    };
    return {
      count: n,
      detail: chart.title,
      chart,
      data: {
        drawn: true,
        note: 'The chart is shown to the teacher under your answer, with a table of its numbers. Describe what it shows in a few sentences; do not draw it again or list every number.',
      },
    };
  },
});
