import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';

export type PaperSectionType = 'mcq' | 'very_short' | 'short' | 'long' | 'case';

export const SECTION_TYPE_LABEL: Record<PaperSectionType, string> = {
  mcq: 'Multiple choice',
  very_short: 'Very short answer',
  short: 'Short answer',
  long: 'Long answer',
  case: 'Case / source based',
};

/** Answer lines printed under each question when the paper doubles as an answer sheet. */
const LINES_FOR: Record<PaperSectionType, number> = {
  mcq: 0,
  very_short: 2,
  short: 4,
  long: 8,
  case: 6,
};

export type PaperSection = {
  title: string;
  type: PaperSectionType;
  count: number;
  marksEach: number;
  /** Optional: an "attempt any N" choice. 0 = attempt all. */
  attempt: number;
  /** One question per line; blank lines are left for the teacher to fill. */
  questions: string;
};

export type QuestionPaperInput = {
  school: string;
  exam: string;
  className: string;
  subject: string;
  timeAllowed: string;
  maxMarks: number;
  instructions: string;
  sections: PaperSection[];
  answerLines: boolean;
};

export function defaultQuestionPaperInput(): QuestionPaperInput {
  return {
    school: 'Your School Name',
    exam: 'Half Yearly Examination 2026-27',
    className: 'Class 10',
    subject: 'Science',
    timeAllowed: '3 hours',
    maxMarks: 80,
    instructions: [
      'This question paper has 5 sections: A, B, C, D and E.',
      'All questions are compulsory. Internal choice is given where stated.',
      'Write the question number clearly before each answer.',
      'Draw neat, labelled diagrams wherever necessary.',
    ].join('\n'),
    sections: [
      { title: 'Section A', type: 'mcq', count: 20, marksEach: 1, attempt: 0, questions: '' },
      { title: 'Section B', type: 'very_short', count: 6, marksEach: 2, attempt: 0, questions: '' },
      { title: 'Section C', type: 'short', count: 7, marksEach: 3, attempt: 0, questions: '' },
      { title: 'Section D', type: 'long', count: 3, marksEach: 5, attempt: 0, questions: '' },
      { title: 'Section E', type: 'case', count: 3, marksEach: 4, attempt: 0, questions: '' },
    ],
    answerLines: false,
  };
}

export type PaperTotals = {
  sections: Array<{
    title: string;
    type: string;
    questions: number;
    attempt: number;
    marksEach: number;
    marks: number;
  }>;
  totalQuestions: number;
  totalMarks: number;
  matchesMax: boolean;
};

export function paperTotals(input: QuestionPaperInput): PaperTotals {
  const sections = input.sections.map((s) => {
    const count = Math.max(0, Math.floor(s.count || 0));
    const attempt = s.attempt > 0 && s.attempt < count ? Math.floor(s.attempt) : count;
    return {
      title: s.title,
      type: SECTION_TYPE_LABEL[s.type],
      questions: count,
      attempt,
      marksEach: s.marksEach,
      marks: attempt * (s.marksEach || 0),
    };
  });
  const totalMarks = sections.reduce((t, s) => t + s.marks, 0);
  return {
    sections,
    totalQuestions: sections.reduce((t, s) => t + s.questions, 0),
    totalMarks,
    matchesMax: !input.maxMarks || totalMarks === input.maxMarks,
  };
}

export function buildQuestionPaper(input: QuestionPaperInput): ToolDoc {
  const totals = paperTotals(input);
  const blocks: ToolBlock[] = [];
  if (input.school.trim()) blocks.push({ t: 'title', text: input.school.trim() });
  blocks.push({
    t: 'subtitle',
    text: [input.exam, `${input.className} - ${input.subject}`]
      .filter((s) => s.trim())
      .join('  |  '),
  });
  blocks.push({
    t: 'fields',
    items: [
      ['Time allowed', input.timeAllowed],
      ['Maximum marks', String(input.maxMarks || totals.totalMarks)],
    ],
  });
  blocks.push({
    t: 'fields',
    items: [
      ['Name', ''],
      ['Roll No', ''],
      ['Section', ''],
    ],
  });
  const instr = input.instructions
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (instr.length) {
    blocks.push({ t: 'h', text: 'General Instructions' });
    blocks.push({ t: 'ol', items: instr });
  }

  let qNo = 0;
  input.sections.forEach((s, si) => {
    const sum = totals.sections[si];
    if (!sum.questions) return;
    const choice =
      sum.attempt < sum.questions ? ` Attempt any ${sum.attempt} of ${sum.questions}.` : '';
    blocks.push({
      t: 'h',
      text: `${s.title.trim() || `Section ${si + 1}`} - ${SECTION_TYPE_LABEL[s.type]}`,
    });
    blocks.push({
      t: 'p',
      text: `${sum.questions} question${sum.questions === 1 ? '' : 's'} of ${s.marksEach} mark${s.marksEach === 1 ? '' : 's'} each.${choice} (${sum.marks} marks)`,
      italic: true,
    });
    const written = s.questions.split('\n').map((l) => l.trim());
    for (let i = 0; i < sum.questions; i += 1) {
      qNo += 1;
      const text =
        written[i] || '__________________________________________________________________';
      const isMcq = s.type === 'mcq';
      const options = isMcq ? parseInlineOptions(text) : undefined;
      blocks.push({
        t: 'q',
        n: qNo,
        text: options ? options.stem : text,
        options: options
          ? options.options
          : isMcq && !written[i]
            ? ['__________', '__________', '__________', '__________']
            : undefined,
        marks: `${s.marksEach}`,
        lines: input.answerLines ? LINES_FOR[s.type] : 0,
      });
    }
  });

  blocks.push({ t: 'break' });
  blocks.push({ t: 'title', text: 'Blueprint / Marks Distribution' });
  blocks.push({ t: 'subtitle', text: `${input.exam} - ${input.className} ${input.subject}` });
  blocks.push({
    t: 'table',
    head: ['Section', 'Type', 'Questions', 'To attempt', 'Marks each', 'Marks'],
    rows: [
      ...totals.sections.map((s) => [
        s.title,
        s.type,
        String(s.questions),
        String(s.attempt),
        String(s.marksEach),
        String(s.marks),
      ]),
      ['Total', '', String(totals.totalQuestions), '', '', String(totals.totalMarks)],
    ],
    widths: [1.2, 2, 1, 1, 1, 0.9],
  });
  if (!totals.matchesMax) {
    blocks.push({
      t: 'note',
      text: `Note: sections add up to ${totals.totalMarks} marks, but maximum marks is set to ${input.maxMarks}.`,
    });
  }
  return {
    filename: safeFilename(`${input.className}-${input.subject}-${input.exam}`, 'question-paper'),
    blocks,
  };
}

/** "Stem? (A) x (B) y (C) z (D) w" on one line -> stem + options. */
export function parseInlineOptions(line: string): { stem: string; options: string[] } | null {
  const m =
    /^(.*?)\s*\(A\)\s*(.+?)\s*\(B\)\s*(.+?)(?:\s*\(C\)\s*(.+?))?(?:\s*\(D\)\s*(.+?))?\s*$/i.exec(
      line,
    );
  if (!m) return null;
  return {
    stem: m[1].trim(),
    options: [m[2], m[3], m[4], m[5]]
      .filter((o): o is string => !!o && !!o.trim())
      .map((o) => o.trim()),
  };
}
