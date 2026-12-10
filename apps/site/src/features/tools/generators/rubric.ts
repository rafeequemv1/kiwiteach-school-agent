import { safeFilename, type ToolDoc } from '../doc/toolDoc';
import { RUBRIC_PRESETS } from './rubricPresets';
import type { RubricCriterion, RubricPresetId } from './rubricTypes';

export const LEVEL_LABELS: Record<3 | 4 | 5, string[]> = {
  3: ['Excellent', 'Satisfactory', 'Needs improvement'],
  4: ['Excellent', 'Proficient', 'Developing', 'Beginning'],
  5: ['Outstanding', 'Very good', 'Good', 'Developing', 'Beginning'],
};

/** Map 4 stored tiers onto 3, 4 or 5 levels. */
export function tierDescriptors(tiers: RubricCriterion['tiers'], levels: 3 | 4 | 5): string[] {
  if (levels === 4) return [...tiers];
  if (levels === 3) return [tiers[0], tiers[1], tiers[3]];
  return [
    tiers[0],
    tiers[1],
    `Meets most expectations: ${tiers[1].charAt(0).toLowerCase()}${tiers[1].slice(1)} with some gaps.`,
    tiers[2],
    tiers[3],
  ];
}

export type RubricInput = {
  title: string;
  className: string;
  levels: 3 | 4 | 5;
  levelLabels: string[];
  maxPointsPerCriterion: number;
  criteria: RubricCriterion[];
};

export function defaultRubricInput(preset: RubricPresetId = 'essay'): RubricInput {
  return {
    title: `${RUBRIC_PRESETS[preset].label} rubric`,
    className: 'Class 8',
    levels: 4,
    levelLabels: [...LEVEL_LABELS[4]],
    maxPointsPerCriterion: 4,
    criteria: RUBRIC_PRESETS[preset].criteria.map((c) => ({
      ...c,
      tiers: [...c.tiers] as RubricCriterion['tiers'],
    })),
  };
}

/** Points for each level column, highest first (e.g. 4,3,2,1). */
export function levelPoints(levels: number, maxPoints: number): number[] {
  const max = Math.max(1, maxPoints);
  if (levels <= 1) return [max];
  // Highest level = max points, lowest = 1, evenly spaced (4,3,2,1 for 4 levels out of 4).
  return Array.from(
    { length: levels },
    (_, i) => Math.round((max - (i * (max - 1)) / (levels - 1)) * 10) / 10,
  );
}

export function buildRubric(input: RubricInput): ToolDoc {
  const pts = levelPoints(input.levels, input.maxPointsPerCriterion);
  const labels = Array.from(
    { length: input.levels },
    (_, i) => input.levelLabels[i] || LEVEL_LABELS[input.levels][i],
  );
  const criteria = input.criteria.filter((c) => c.name.trim());
  const totalMax = criteria.reduce((t, c) => t + pts[0] * (c.weight || 1), 0);
  return {
    filename: safeFilename(input.title, 'rubric'),
    blocks: [
      { t: 'title', text: input.title.trim() || 'Rubric' },
      {
        t: 'subtitle',
        text: [input.className, `Total: ${totalMax} points`].filter(Boolean).join('  |  '),
      },
      {
        t: 'fields',
        items: [
          ['Student', ''],
          ['Date', ''],
          ['Score', `____ / ${totalMax}`],
        ],
      },
      {
        t: 'table',
        head: ['Criteria', ...labels.map((l, i) => `${l} (${pts[i]})`)],
        rows: criteria.map((c) => [
          c.weight && c.weight !== 1 ? `${c.name} (x${c.weight})` : c.name,
          ...tierDescriptors(c.tiers, input.levels),
        ]),
        widths: [1.1, ...labels.map(() => 1.6)],
      },
      { t: 'h', text: 'Teacher feedback' },
      { t: 'lines', count: 3 },
    ],
  };
}
