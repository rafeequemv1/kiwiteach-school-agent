import { OPTION_LETTERS, safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { seededRandom, shuffle } from './random';

export type McqQuestion = { text: string; options: string[]; answer: number };

export type McqQuizInput = {
  title: string;
  school: string;
  subject: string;
  className: string;
  timeMinutes: number;
  marksPerQuestion: number;
  negativeMarks: number;
  instructions: string;
  questions: McqQuestion[];
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  includeAnswerKey: boolean;
  seed: number;
};

/**
 * Parse pasted questions. Accepts the common format teachers paste from Word:
 *   1. What is the unit of force?
 *   A) Joule  B) Newton  (options on separate lines or one line)
 *   Answer: B
 * An option marked with * (e.g. "*B) Newton") is also taken as the answer.
 */
export function parseMcqText(raw: string): McqQuestion[] {
  const lines = String(raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim());
  const questions: McqQuestion[] = [];
  let cur: McqQuestion | null = null;
  const optionRe = /(\*?)\(?([A-Fa-f])[).:]\s*/g;

  const pushOptionsFrom = (line: string) => {
    const q = cur;
    if (!q) return;
    const marks: Array<{ idx: number; letter: string; star: boolean; start: number }> = [];
    let m: RegExpExecArray | null;
    optionRe.lastIndex = 0;
    for (m = optionRe.exec(line); m; m = optionRe.exec(line)) {
      const letter = m[2].toUpperCase();
      // Only treat as an option marker at the start or after whitespace.
      if (m.index > 0 && !/\s/.test(line[m.index - 1])) continue;
      marks.push({ idx: m.index, letter, star: m[1] === '*', start: m.index + m[0].length });
    }
    marks.forEach((mk, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].idx : line.length;
      const text = line.slice(mk.start, end).trim();
      if (!text) return;
      q.options.push(text);
      if (mk.star) q.answer = q.options.length - 1;
    });
  };

  for (const line of lines) {
    if (!line) continue;
    const ans = /^(answer|ans|correct)\s*[:.-]\s*\(?([A-Fa-f])\)?/i.exec(line);
    if (ans && cur) {
      cur.answer = ans[2].toUpperCase().charCodeAt(0) - 65;
      continue;
    }
    if (/^\*?\s*\(?[A-Fa-f][).:]\s+\S/.test(line) && cur) {
      pushOptionsFrom(line);
      continue;
    }
    const q = /^(?:q(?:uestion)?\s*)?(\d+)\s*[.):-]\s*(.+)$/i.exec(line);
    if (q || !cur || cur.options.length) {
      cur = { text: (q ? q[2] : line).trim(), options: [], answer: -1 };
      questions.push(cur);
      continue;
    }
    cur.text += ` ${line}`;
  }
  return questions.filter((q) => q.text && q.options.length >= 2);
}

export const SAMPLE_MCQS: McqQuestion[] = [
  {
    text: 'Which organelle is known as the powerhouse of the cell?',
    options: ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'],
    answer: 1,
  },
  {
    text: 'What is the SI unit of force?',
    options: ['Joule', 'Watt', 'Newton', 'Pascal'],
    answer: 2,
  },
  {
    text: 'Which gas do plants absorb during photosynthesis?',
    options: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'],
    answer: 2,
  },
  {
    text: 'The chemical formula of common salt is:',
    options: ['NaCl', 'KCl', 'NaOH', 'CaCO3'],
    answer: 0,
  },
  {
    text: 'Which of these is a renewable source of energy?',
    options: ['Coal', 'Petroleum', 'Natural gas', 'Solar energy'],
    answer: 3,
  },
];

export function defaultMcqInput(): McqQuizInput {
  return {
    title: 'Science Quiz',
    school: '',
    subject: 'Science',
    className: 'Class 8',
    timeMinutes: 20,
    marksPerQuestion: 1,
    negativeMarks: 0,
    instructions:
      'Choose the correct option for each question. Each question has only one correct answer.',
    questions: SAMPLE_MCQS.map((q) => ({ ...q, options: [...q.options] })),
    shuffleQuestions: false,
    shuffleOptions: false,
    includeAnswerKey: true,
    seed: 1,
  };
}

/** Order questions/options as the student will see them, tracking where each answer moved. */
export function arrangeMcqs(
  input: Pick<McqQuizInput, 'questions' | 'shuffleQuestions' | 'shuffleOptions' | 'seed'>,
): McqQuestion[] {
  const rnd = seededRandom(input.seed);
  const valid = input.questions.filter(
    (q) => q.text.trim() && q.options.filter((o) => o.trim()).length >= 2,
  );
  const ordered = input.shuffleQuestions ? shuffle(valid, rnd) : valid;
  return ordered.map((q) => {
    const opts = q.options
      .map((text, i) => ({ text, correct: i === q.answer }))
      .filter((o) => o.text.trim());
    const arranged = input.shuffleOptions ? shuffle(opts, rnd) : opts;
    return {
      text: q.text.trim(),
      options: arranged.map((o) => o.text.trim()),
      answer: arranged.findIndex((o) => o.correct),
    };
  });
}

export function buildMcqQuiz(input: McqQuizInput): ToolDoc {
  const qs = arrangeMcqs(input);
  const total = qs.length * input.marksPerQuestion;
  const blocks: ToolBlock[] = [];
  if (input.school.trim()) blocks.push({ t: 'subtitle', text: input.school.trim() });
  blocks.push({ t: 'title', text: input.title.trim() || 'Multiple Choice Quiz' });
  const meta = [
    input.className,
    input.subject,
    input.timeMinutes ? `Time: ${input.timeMinutes} min` : '',
    `Total marks: ${total}`,
  ]
    .filter(Boolean)
    .join('  |  ');
  blocks.push({ t: 'subtitle', text: meta });
  blocks.push({
    t: 'fields',
    items: [
      ['Name', ''],
      ['Roll No', ''],
      ['Date', ''],
    ],
  });
  const marking =
    `Each question carries ${input.marksPerQuestion} mark${input.marksPerQuestion === 1 ? '' : 's'}` +
    (input.negativeMarks > 0
      ? `; ${input.negativeMarks} mark${input.negativeMarks === 1 ? '' : 's'} will be deducted for each wrong answer.`
      : '.');
  if (input.instructions.trim())
    blocks.push({
      t: 'p',
      text: `Instructions: ${input.instructions.trim()} ${marking}`,
      italic: true,
    });
  else blocks.push({ t: 'p', text: marking, italic: true });
  qs.forEach((q, i) => {
    blocks.push({ t: 'q', n: i + 1, text: q.text, options: q.options });
  });

  if (input.includeAnswerKey && qs.length) {
    blocks.push({ t: 'break' });
    blocks.push({ t: 'title', text: 'Answer Key' });
    blocks.push({ t: 'subtitle', text: input.title.trim() || 'Multiple Choice Quiz' });
    const perRow = 5;
    const rows: string[][] = [];
    for (let i = 0; i < qs.length; i += perRow) {
      rows.push(
        Array.from({ length: perRow }, (_, k) => {
          const q = qs[i + k];
          return q ? `${i + k + 1}. ${q.answer >= 0 ? OPTION_LETTERS[q.answer] : '?'}` : '';
        }),
      );
    }
    blocks.push({ t: 'table', head: Array.from({ length: perRow }, () => 'Q. Answer'), rows });
    const missing = qs.map((q, i) => (q.answer < 0 ? i + 1 : 0)).filter(Boolean);
    if (missing.length)
      blocks.push({
        t: 'note',
        text: `No correct answer marked for question(s): ${missing.join(', ')}.`,
      });
  }
  return { filename: safeFilename(input.title, 'mcq-quiz'), blocks };
}

/** Blank "multiple choice question template" sheets for teachers to fill in by hand. */
export function buildMcqTemplate(opts: {
  count: number;
  optionCount: number;
  title: string;
}): ToolDoc {
  const n = Math.max(1, Math.min(100, Math.floor(opts.count)));
  const k = Math.max(2, Math.min(6, Math.floor(opts.optionCount)));
  const blocks: ToolBlock[] = [
    { t: 'title', text: opts.title.trim() || 'Multiple Choice Questions' },
    {
      t: 'fields',
      items: [
        ['Name', ''],
        ['Class', ''],
        ['Date', ''],
      ],
    },
    {
      t: 'p',
      text: 'Write each question and its options. Circle the correct answer.',
      italic: true,
    },
  ];
  for (let i = 1; i <= n; i += 1) {
    blocks.push({
      t: 'q',
      n: i,
      text: '______________________________________________________________',
      options: Array.from({ length: k }, () => '______________________________'),
    });
  }
  return { filename: safeFilename(`${opts.title || 'mcq'}-template`, 'mcq-template'), blocks };
}
