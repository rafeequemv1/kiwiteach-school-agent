import { safeFilename, type ToolDoc } from '../doc/toolDoc';

/** A criterion with descriptors from strongest to weakest (4 quality tiers). */
export type RubricCriterion = {
  name: string;
  tiers: [string, string, string, string];
  weight: number;
};

export type RubricPresetId =
  | 'essay'
  | 'presentation'
  | 'project'
  | 'lab_report'
  | 'group_work'
  | 'poster'
  | 'problem_solving'
  | 'reading_response';

export const RUBRIC_PRESETS: Record<
  RubricPresetId,
  { label: string; criteria: RubricCriterion[] }
> = {
  essay: {
    label: 'Essay / writing',
    criteria: [
      {
        name: 'Ideas and content',
        weight: 1,
        tiers: [
          'Clear, insightful main idea fully developed with strong, relevant details.',
          'Clear main idea developed with relevant details.',
          'Main idea present but only partly developed; some details off topic.',
          'Main idea unclear; few or no supporting details.',
        ],
      },
      {
        name: 'Organisation',
        weight: 1,
        tiers: [
          'Logical structure with an engaging introduction, smooth transitions and a strong conclusion.',
          'Clear beginning, middle and end with mostly smooth transitions.',
          'Some structure but transitions are weak or ideas jump around.',
          'Little or no structure; hard to follow.',
        ],
      },
      {
        name: 'Language and style',
        weight: 1,
        tiers: [
          'Precise, varied vocabulary and sentence structure suited to purpose and audience.',
          'Appropriate vocabulary with some sentence variety.',
          'Simple or repetitive vocabulary and sentences.',
          'Limited vocabulary; meaning is often unclear.',
        ],
      },
      {
        name: 'Grammar and spelling',
        weight: 1,
        tiers: [
          'Virtually no errors in grammar, spelling or punctuation.',
          'A few minor errors that do not affect meaning.',
          'Several errors that sometimes distract the reader.',
          'Frequent errors that make the writing hard to read.',
        ],
      },
    ],
  },
  presentation: {
    label: 'Oral presentation',
    criteria: [
      {
        name: 'Content and understanding',
        weight: 1,
        tiers: [
          'Accurate, thorough content showing deep understanding; answers questions confidently.',
          'Accurate content showing good understanding.',
          'Some inaccuracies or gaps in understanding.',
          'Content inaccurate or largely missing.',
        ],
      },
      {
        name: 'Organisation',
        weight: 1,
        tiers: [
          'Clear, logical sequence that is easy to follow throughout.',
          'Mostly logical sequence.',
          'Sequence is sometimes hard to follow.',
          'No clear sequence.',
        ],
      },
      {
        name: 'Delivery',
        weight: 1,
        tiers: [
          'Confident; clear voice, steady pace and regular eye contact.',
          'Mostly clear voice and pace; some eye contact.',
          'Often reads from notes; voice or pace uneven.',
          'Hard to hear or follow; little eye contact.',
        ],
      },
      {
        name: 'Visual aids',
        weight: 1,
        tiers: [
          'Visuals are clear, relevant and strengthen the message.',
          'Visuals are clear and relevant.',
          'Visuals are cluttered or only partly relevant.',
          'Visuals missing or distracting.',
        ],
      },
      {
        name: 'Time management',
        weight: 1,
        tiers: [
          'Finishes within the time limit with a strong close.',
          'Finishes close to the time limit.',
          'Noticeably over or under time.',
          'Far over or under time.',
        ],
      },
    ],
  },
  project: {
    label: 'Science / research project',
    criteria: [
      {
        name: 'Research and information',
        weight: 1,
        tiers: [
          'Uses several reliable sources; information is accurate and well summarised.',
          'Uses reliable sources; information is mostly accurate.',
          'Limited sources; some information inaccurate.',
          'Little research; information is inaccurate or copied.',
        ],
      },
      {
        name: 'Method and process',
        weight: 1,
        tiers: [
          'Plan is detailed and followed carefully; steps clearly recorded.',
          'Plan is clear and mostly followed.',
          'Plan is vague or steps are incomplete.',
          'No clear plan or record of steps.',
        ],
      },
      {
        name: 'Analysis and conclusion',
        weight: 1,
        tiers: [
          'Draws well-supported conclusions linked to evidence; notes limitations.',
          'Draws conclusions supported by evidence.',
          'Conclusions only partly supported.',
          'No conclusion or not linked to evidence.',
        ],
      },
      {
        name: 'Creativity',
        weight: 1,
        tiers: [
          'Original idea or approach that goes beyond the task.',
          'Some original thinking.',
          'Mostly follows examples with little originality.',
          'No evidence of original thinking.',
        ],
      },
      {
        name: 'Presentation of work',
        weight: 1,
        tiers: [
          'Neat, well-labelled and complete; sources cited.',
          'Neat and mostly complete.',
          'Somewhat untidy or incomplete.',
          'Untidy and incomplete.',
        ],
      },
    ],
  },
  lab_report: {
    label: 'Lab report / practical',
    criteria: [
      {
        name: 'Aim and hypothesis',
        weight: 1,
        tiers: [
          'Clear aim and testable hypothesis with scientific reasoning.',
          'Clear aim and testable hypothesis.',
          'Aim or hypothesis unclear.',
          'Aim and hypothesis missing.',
        ],
      },
      {
        name: 'Procedure and safety',
        weight: 1,
        tiers: [
          'Steps complete and repeatable; safety precautions stated and followed.',
          'Steps mostly complete; safety mentioned.',
          'Steps incomplete; safety not considered.',
          'Procedure missing or unsafe.',
        ],
      },
      {
        name: 'Observations and data',
        weight: 1,
        tiers: [
          'Accurate data in well-labelled tables or graphs with units.',
          'Data recorded with minor labelling errors.',
          'Data incomplete or poorly organised.',
          'Little or no data recorded.',
        ],
      },
      {
        name: 'Result and conclusion',
        weight: 1,
        tiers: [
          'Conclusion explains results using theory and discusses errors.',
          'Conclusion matches results.',
          'Conclusion only partly matches results.',
          'No conclusion.',
        ],
      },
    ],
  },
  group_work: {
    label: 'Group work / collaboration',
    criteria: [
      {
        name: 'Contribution',
        weight: 1,
        tiers: [
          'Consistently contributes useful ideas and completes all tasks.',
          'Usually contributes and completes tasks.',
          'Sometimes contributes; needs reminders.',
          'Rarely contributes.',
        ],
      },
      {
        name: 'Teamwork',
        weight: 1,
        tiers: [
          'Listens, encourages others and helps resolve disagreements.',
          'Listens and works well with others.',
          'Sometimes works well with others.',
          'Rarely cooperates.',
        ],
      },
      {
        name: 'Responsibility',
        weight: 1,
        tiers: [
          'Always on time and prepared; takes initiative.',
          'Usually on time and prepared.',
          'Sometimes late or unprepared.',
          'Often late or unprepared.',
        ],
      },
      {
        name: 'Quality of shared work',
        weight: 1,
        tiers: [
          "Group product is excellent and reflects everyone's input.",
          'Group product is good.',
          'Group product is acceptable but uneven.',
          'Group product is incomplete.',
        ],
      },
    ],
  },
  poster: {
    label: 'Poster / chart',
    criteria: [
      {
        name: 'Content accuracy',
        weight: 1,
        tiers: [
          'All facts accurate and relevant to the topic.',
          'Most facts accurate and relevant.',
          'Several inaccuracies.',
          'Mostly inaccurate or off topic.',
        ],
      },
      {
        name: 'Layout and design',
        weight: 1,
        tiers: [
          'Attractive, well organised and easy to read from a distance.',
          'Organised and readable.',
          'Somewhat cluttered or hard to read.',
          'Disorganised and hard to read.',
        ],
      },
      {
        name: 'Use of visuals',
        weight: 1,
        tiers: [
          'Relevant, labelled visuals that explain the topic.',
          'Relevant visuals, mostly labelled.',
          'Few or unlabelled visuals.',
          'No relevant visuals.',
        ],
      },
      {
        name: 'Creativity',
        weight: 1,
        tiers: [
          'Highly original and engaging.',
          'Some creative touches.',
          'Plain with little creativity.',
          'No creative effort.',
        ],
      },
    ],
  },
  problem_solving: {
    label: 'Maths problem solving',
    criteria: [
      {
        name: 'Understanding the problem',
        weight: 1,
        tiers: [
          'Identifies all key information and what is asked.',
          'Identifies most key information.',
          'Identifies some key information.',
          'Misunderstands the problem.',
        ],
      },
      {
        name: 'Strategy',
        weight: 1,
        tiers: [
          'Chooses an efficient strategy and applies it fully.',
          'Chooses a suitable strategy.',
          'Strategy only partly suitable.',
          'No clear strategy.',
        ],
      },
      {
        name: 'Accuracy',
        weight: 1,
        tiers: [
          'All calculations correct with units.',
          'Minor calculation errors.',
          'Several errors that affect the answer.',
          'Mostly incorrect.',
        ],
      },
      {
        name: 'Explanation',
        weight: 1,
        tiers: [
          'Clearly explains and checks each step.',
          'Explains most steps.',
          'Explanation incomplete.',
          'No explanation.',
        ],
      },
    ],
  },
  reading_response: {
    label: 'Reading response / comprehension',
    criteria: [
      {
        name: 'Comprehension',
        weight: 1,
        tiers: [
          'Shows full understanding of the text, including implied meaning.',
          'Shows good understanding of the main ideas.',
          'Shows partial understanding.',
          'Shows little understanding.',
        ],
      },
      {
        name: 'Use of evidence',
        weight: 1,
        tiers: [
          'Supports every point with well-chosen quotations or examples.',
          'Supports most points with evidence.',
          'Uses little evidence.',
          'No evidence from the text.',
        ],
      },
      {
        name: 'Personal response',
        weight: 1,
        tiers: [
          'Thoughtful, original response that connects to wider ideas.',
          'Clear personal response.',
          'Brief or general response.',
          'No personal response.',
        ],
      },
      {
        name: 'Expression',
        weight: 1,
        tiers: [
          'Clear, fluent and accurate writing.',
          'Clear writing with few errors.',
          'Some errors affect clarity.',
          'Errors make the response hard to read.',
        ],
      },
    ],
  },
};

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
