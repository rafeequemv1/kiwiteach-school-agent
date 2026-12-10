import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';

export type LessonModel = '5e' | 'direct' | 'inquiry';

type Phase = { name: string; share: number; teacher: string; students: string };

/** Phase templates; {topic} is filled in. Shares add up to 1. */
export const LESSON_MODELS: Record<LessonModel, { label: string; phases: Phase[] }> = {
  '5e': {
    label: '5E model (Engage, Explore, Explain, Elaborate, Evaluate)',
    phases: [
      {
        name: 'Engage',
        share: 0.12,
        teacher:
          'Open with a question, image or short demonstration about {topic} that connects to everyday life; draw out prior knowledge.',
        students:
          'Share what they already know or think about {topic}; note one question they want answered.',
      },
      {
        name: 'Explore',
        share: 0.25,
        teacher:
          'Set a short hands-on task or guided investigation on {topic}; circulate and ask probing questions.',
        students:
          'Work in pairs or small groups to observe, try and record findings about {topic}.',
      },
      {
        name: 'Explain',
        share: 0.25,
        teacher:
          'Build on their findings to explain the key ideas and vocabulary of {topic}; use a diagram or worked example.',
        students: 'Compare their findings with the explanation; take notes and ask questions.',
      },
      {
        name: 'Elaborate',
        share: 0.23,
        teacher: 'Give a new situation or problem where students apply {topic}.',
        students: 'Apply the idea to the new problem; discuss and justify answers with a partner.',
      },
      {
        name: 'Evaluate',
        share: 0.15,
        teacher:
          'Check understanding with a short quiz, exit ticket or questioning; give feedback.',
        students: 'Answer the check questions and reflect on what they learnt about {topic}.',
      },
    ],
  },
  direct: {
    label: 'Direct instruction (I do, We do, You do)',
    phases: [
      {
        name: 'Warm-up and recap',
        share: 0.1,
        teacher: 'Quick recap of the previous lesson and the objective for {topic}.',
        students: 'Answer recap questions.',
      },
      {
        name: 'I do: teacher modelling',
        share: 0.25,
        teacher: 'Explain {topic} step by step with clear examples; think aloud.',
        students: 'Watch, listen and note the steps.',
      },
      {
        name: 'We do: guided practice',
        share: 0.25,
        teacher:
          'Work through examples together; ask students to suggest each next step; correct misconceptions.',
        students: 'Solve examples with the teacher; answer questions.',
      },
      {
        name: 'You do: independent practice',
        share: 0.3,
        teacher: 'Give graded practice questions on {topic}; support students who need help.',
        students: 'Work independently on practice questions.',
      },
      {
        name: 'Plenary',
        share: 0.1,
        teacher: 'Review answers, summarise the key points and set homework.',
        students: 'Check their work and summarise what they learnt.',
      },
    ],
  },
  inquiry: {
    label: 'Inquiry-based learning',
    phases: [
      {
        name: 'Ask',
        share: 0.15,
        teacher: 'Present a puzzling question or phenomenon about {topic}.',
        students: 'Generate their own questions about {topic}.',
      },
      {
        name: 'Investigate',
        share: 0.35,
        teacher: 'Provide resources and guide students as they investigate.',
        students: 'Research, experiment or gather evidence in groups.',
      },
      {
        name: 'Create',
        share: 0.2,
        teacher: 'Help groups organise their findings.',
        students: 'Prepare a short explanation, chart or model of their findings.',
      },
      {
        name: 'Discuss',
        share: 0.2,
        teacher: 'Lead a discussion comparing findings and clarify the key ideas of {topic}.',
        students: 'Present findings and respond to other groups.',
      },
      {
        name: 'Reflect',
        share: 0.1,
        teacher: 'Ask students to reflect on what they learnt and what they still wonder about.',
        students: 'Write a short reflection.',
      },
    ],
  },
};

export const BLOOM_VERBS = [
  'define',
  'describe',
  'explain',
  'compare',
  'apply',
  'calculate',
  'analyse',
  'evaluate',
  'design',
  'justify',
];

export type LessonPlanInput = {
  teacher: string;
  subject: string;
  className: string;
  topic: string;
  durationMinutes: number;
  model: LessonModel;
  objectives: string;
  materials: string;
  priorKnowledge: string;
  homework: string;
  includeDifferentiation: boolean;
};

export function defaultLessonPlanInput(): LessonPlanInput {
  return {
    teacher: '',
    subject: 'Science',
    className: 'Class 7',
    topic: 'Photosynthesis',
    durationMinutes: 40,
    model: '5e',
    objectives: suggestObjectives('Photosynthesis').join('\n'),
    materials: 'Whiteboard, leaf samples, iodine solution, worksheet, projector',
    priorKnowledge: 'Plants need sunlight and water to grow.',
    homework: 'Draw and label a diagram showing the inputs and outputs of photosynthesis.',
    includeDifferentiation: true,
  };
}

export function suggestObjectives(topic: string): string[] {
  const t = topic.trim() || 'the topic';
  return [
    `Define ${t} and its key terms.`,
    `Explain how ${t} works using a labelled diagram or example.`,
    `Apply ${t} to answer an unfamiliar question or real-life situation.`,
  ];
}

/** Split the lesson into whole minutes per phase that add up exactly to the duration. */
export function phaseMinutes(shares: number[], duration: number): number[] {
  const total = Math.max(5, Math.round(duration));
  const raw = shares.map((s) => s * total);
  const mins = raw.map((m) => Math.max(1, Math.floor(m)));
  let left = total - mins.reduce((a, b) => a + b, 0);
  const order = raw.map((m, i) => ({ i, frac: m - Math.floor(m) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left -= 1) mins[order[k].i] += 1;
  for (let k = mins.length - 1; left < 0 && k >= 0; k -= 1) {
    while (left < 0 && mins[k] > 1) {
      mins[k] -= 1;
      left += 1;
    }
  }
  return mins;
}

export function buildLessonPlan(input: LessonPlanInput): ToolDoc {
  const topic = input.topic.trim() || 'Lesson topic';
  const model = LESSON_MODELS[input.model];
  const mins = phaseMinutes(
    model.phases.map((p) => p.share),
    input.durationMinutes,
  );
  const lines = (s: string) =>
    s
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  const blocks: ToolBlock[] = [
    { t: 'title', text: `Lesson Plan: ${topic}` },
    {
      t: 'subtitle',
      text: [
        input.subject,
        input.className,
        `${Math.round(input.durationMinutes)} minutes`,
        model.label.split(' (')[0],
      ]
        .filter(Boolean)
        .join('  |  '),
    },
    {
      t: 'fields',
      items: [
        ['Teacher', input.teacher],
        ['Date', ''],
        ['Period', ''],
      ],
    },
    { t: 'h', text: 'Learning objectives' },
    { t: 'p', text: 'By the end of the lesson, students will be able to:' },
    {
      t: 'ol',
      items: lines(input.objectives).length ? lines(input.objectives) : suggestObjectives(topic),
    },
  ];
  if (input.priorKnowledge.trim())
    blocks.push({ t: 'h', text: 'Prior knowledge' }, { t: 'p', text: input.priorKnowledge.trim() });
  if (input.materials.trim())
    blocks.push(
      { t: 'h', text: 'Materials and resources' },
      {
        t: 'ul',
        items: input.materials
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter(Boolean),
      },
    );
  let clock = 0;
  blocks.push({ t: 'h', text: 'Lesson flow' });
  blocks.push({
    t: 'table',
    head: ['Time', 'Stage', 'Teacher activity', 'Student activity'],
    rows: model.phases.map((p, i) => {
      const from = clock;
      clock += mins[i];
      return [
        `${from}-${clock} min`,
        p.name,
        p.teacher.replace(/\{topic\}/g, topic),
        p.students.replace(/\{topic\}/g, topic),
      ];
    }),
    widths: [0.8, 1, 2.4, 2.2],
  });
  blocks.push({ t: 'h', text: 'Assessment' });
  blocks.push({
    t: 'ul',
    items: [
      'Questioning during the lesson to check understanding.',
      `Exit ticket: 3 quick questions on ${topic}.`,
      'Observation of group and individual work.',
    ],
  });
  if (input.includeDifferentiation) {
    blocks.push({ t: 'h', text: 'Differentiation' });
    blocks.push({
      t: 'ul',
      items: [
        'Support: give a partly completed diagram or worked example and key-word list.',
        `Stretch: ask students to explain how ${topic} connects to a related idea or real-world problem.`,
        'Pair students of mixed ability for practice tasks.',
      ],
    });
  }
  if (input.homework.trim())
    blocks.push({ t: 'h', text: 'Homework' }, { t: 'p', text: input.homework.trim() });
  blocks.push({ t: 'h', text: 'Reflection (after the lesson)' }, { t: 'lines', count: 3 });
  return { filename: safeFilename(`Lesson-plan-${topic}`, 'lesson-plan'), blocks };
}
