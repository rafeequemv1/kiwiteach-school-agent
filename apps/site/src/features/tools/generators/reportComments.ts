import { safeFilename, type ToolDoc } from '../doc/toolDoc';
import { pick, seededRandom, shuffle } from './random';

export type Pronoun = 'he' | 'she' | 'they';
export type PerformanceLevel = 'excellent' | 'good' | 'satisfactory' | 'needs_support';
export type CommentTone = 'warm' | 'formal';

export const LEVEL_LABEL: Record<PerformanceLevel, string> = {
  excellent: 'Excellent',
  good: 'Good',
  satisfactory: 'Satisfactory',
  needs_support: 'Needs support',
};

export const STRENGTHS: Record<string, string> = {
  participation: 'takes an active part in class discussions',
  homework: 'completes homework carefully and on time',
  curiosity: 'asks thoughtful questions and shows real curiosity',
  teamwork: 'works well with classmates in group activities',
  concepts: 'has a clear understanding of key concepts',
  problem_solving: 'applies concepts confidently to solve problems',
  presentation: 'presents work neatly and with care',
  reading: 'reads widely and with good understanding',
  writing: 'writes clearly and organises ideas well',
  creativity: 'brings creativity and original ideas to tasks',
  leadership: 'shows leadership and helps others',
  behaviour: 'is respectful, attentive and well behaved',
};

export const IMPROVEMENTS: Record<string, string> = {
  revision: 'revise regularly to strengthen long-term understanding',
  homework: 'complete homework on time and with more care',
  focus: 'stay focused during lessons and avoid distractions',
  participation: 'participate more actively in class discussions',
  accuracy: 'check work carefully to avoid careless mistakes',
  time: 'manage time better during tests',
  handwriting: 'improve handwriting and the presentation of work',
  questions: 'ask for help as soon as something is unclear',
  reading: 'read more regularly to build vocabulary',
  practice: 'practise more problems to build speed and confidence',
};

type Forms = {
  sub: string;
  Sub: string;
  obj: string;
  pos: string;
  is: string;
  has: string;
  s: string;
};
function forms(p: Pronoun): Forms {
  if (p === 'he')
    return { sub: 'he', Sub: 'He', obj: 'him', pos: 'his', is: 'is', has: 'has', s: 's' };
  if (p === 'she')
    return { sub: 'she', Sub: 'She', obj: 'her', pos: 'her', is: 'is', has: 'has', s: 's' };
  return { sub: 'they', Sub: 'They', obj: 'them', pos: 'their', is: 'are', has: 'have', s: '' };
}

/** Adjust a "verb-s" phrase for singular they ("takes" -> "take", "is" -> "are", "has" -> "have"). */
export function agree(phrase: string, p: Pronoun): string {
  if (p !== 'they') return phrase;
  return phrase
    .replace(/^is\b/, 'are')
    .replace(/^has\b/, 'have')
    .replace(/^(\w+?)ies\b/, '$1y')
    .replace(/^(\w+?(?:ss|sh|ch|x|o))es\b/, '$1')
    .replace(/^(\w+?)s\b/, '$1');
}

const OPENERS: Record<PerformanceLevel, Record<CommentTone, string[]>> = {
  excellent: {
    warm: [
      '{Name} has had an outstanding term in {subject}.',
      'It has been a pleasure to teach {Name} this term; {pos} work in {subject} is excellent.',
      '{Name} continues to shine in {subject}.',
    ],
    formal: [
      '{Name} has achieved an excellent standard in {subject} this term.',
      '{Name} has demonstrated outstanding performance in {subject}.',
    ],
  },
  good: {
    warm: [
      '{Name} has made good progress in {subject} this term.',
      '{Name} is doing well in {subject} and should be proud of {pos} effort.',
      'I am pleased with the steady progress {Name} has made in {subject}.',
    ],
    formal: [
      '{Name} has performed well in {subject} this term.',
      '{Name} has shown good progress in {subject}.',
    ],
  },
  satisfactory: {
    warm: [
      '{Name} has made satisfactory progress in {subject} this term.',
      '{Name} is working steadily in {subject} and is capable of more.',
      '{Name} has shown a fair understanding of {subject} this term.',
    ],
    formal: [
      '{Name} has achieved a satisfactory standard in {subject}.',
      "{Name}'s performance in {subject} this term has been satisfactory.",
    ],
  },
  needs_support: {
    warm: [
      '{Name} has found some parts of {subject} challenging this term, and with support {sub} can improve.',
      '{Name} is working towards the expected level in {subject}.',
      'This term {Name} has needed extra support in {subject}.',
    ],
    formal: [
      '{Name} has not yet reached the expected standard in {subject}.',
      "{Name}'s progress in {subject} requires additional support.",
    ],
  },
};

const CLOSERS: Record<PerformanceLevel, string[]> = {
  excellent: [
    'Keep up the excellent work!',
    'I look forward to seeing {obj} continue to excel.',
    'Well done on a fantastic term.',
  ],
  good: [
    'With continued effort, {sub} can achieve even more next term.',
    'Keep up the good work.',
    'I am confident {sub} will keep improving.',
  ],
  satisfactory: [
    'With more consistent effort, {sub} can do much better.',
    'I encourage {obj} to aim higher next term.',
    'Regular practice at home will help a great deal.',
  ],
  needs_support: [
    'With regular practice and support at home, I am confident {sub} will improve.',
    'I would welcome a conversation with parents about how we can support {obj} together.',
    'Small, steady steps will make a big difference.',
  ],
};

export type CommentStudent = { name: string; pronoun: Pronoun; level: PerformanceLevel };

export type ReportCommentsInput = {
  subject: string;
  tone: CommentTone;
  strengths: string[];
  improvements: string[];
  variants: number;
  students: CommentStudent[];
  seed: number;
};

function fill(template: string, name: string, subject: string, f: Forms): string {
  return template
    .replace(/\{Name\}/g, name)
    .replace(/\{subject\}/g, subject)
    .replace(/\{sub\}/g, f.sub)
    .replace(/\{obj\}/g, f.obj)
    .replace(/\{pos\}/g, f.pos);
}

export function writeComment(
  student: CommentStudent,
  input: Omit<ReportCommentsInput, 'students' | 'variants'>,
  rnd: () => number,
): string {
  const name = student.name.trim() || 'The student';
  const f = forms(student.pronoun);
  const subject = input.subject.trim() || 'this subject';
  const parts = [fill(pick(OPENERS[student.level][input.tone], rnd), name, subject, f)];
  const strengths = shuffle(
    input.strengths.filter((k) => STRENGTHS[k]),
    rnd,
  )
    .slice(0, 2)
    .map((k) => agree(STRENGTHS[k], student.pronoun));
  if (strengths.length) {
    parts.push(`${f.Sub} ${strengths.join(' and ')}.`);
  }
  const imps = shuffle(
    input.improvements.filter((k) => IMPROVEMENTS[k]),
    rnd,
  )
    .slice(0, student.level === 'excellent' ? 1 : 2)
    .map((k) => IMPROVEMENTS[k]);
  if (imps.length) {
    const lead =
      student.level === 'excellent'
        ? `To reach an even higher level, ${f.sub} should`
        : `${f.Sub} should now aim to`;
    parts.push(`${lead} ${imps.join(' and ')}.`);
  }
  parts.push(fill(pick(CLOSERS[student.level], rnd), name, subject, f));
  return parts.join(' ');
}

export function defaultReportCommentsInput(): ReportCommentsInput {
  return {
    subject: 'Mathematics',
    tone: 'warm',
    strengths: ['participation', 'concepts', 'homework'],
    improvements: ['revision', 'accuracy'],
    variants: 3,
    students: [
      { name: 'Aarav', pronoun: 'he', level: 'excellent' },
      { name: 'Diya', pronoun: 'she', level: 'good' },
      { name: 'Kabir', pronoun: 'he', level: 'satisfactory' },
      { name: 'Meera', pronoun: 'she', level: 'needs_support' },
    ],
    seed: 7,
  };
}

/** "Name, he/she/they, excellent|good|satisfactory|needs support" per line (pronoun and level optional). */
export function parseStudentList(
  raw: string,
  fallback: Omit<CommentStudent, 'name'>,
): CommentStudent[] {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.split(/[,\t;]/).map((s) => s.trim()))
    .filter((cells) => cells[0])
    .map(([name, a = '', b = '']) => {
      const tokens = `${a} ${b}`.toLowerCase();
      const pronoun: Pronoun = /\bshe\b|\bf\b|female|girl/.test(tokens)
        ? 'she'
        : /\bthey\b/.test(tokens)
          ? 'they'
          : /\bhe\b|\bm\b|male|boy/.test(tokens)
            ? 'he'
            : fallback.pronoun;
      const level: PerformanceLevel = /excel|outstand|\ba\b/.test(tokens)
        ? 'excellent'
        : /good|\bb\b/.test(tokens)
          ? 'good'
          : /satisf|average|\bc\b/.test(tokens)
            ? 'satisfactory'
            : /support|weak|improv|\bd\b/.test(tokens)
              ? 'needs_support'
              : fallback.level;
      return { name, pronoun, level };
    });
}

export function buildReportComments(input: ReportCommentsInput): {
  doc: ToolDoc;
  comments: Array<{ student: CommentStudent; options: string[] }>;
} {
  const rnd = seededRandom(input.seed);
  const n = Math.max(1, Math.min(5, input.variants));
  const comments = input.students
    .filter((s) => s.name.trim())
    .map((student) => ({
      student,
      options: Array.from({ length: n }, () => writeComment(student, input, rnd)),
    }));
  const doc: ToolDoc = {
    filename: safeFilename(`${input.subject}-report-card-comments`, 'report-card-comments'),
    blocks: [
      { t: 'title', text: `${input.subject.trim() || 'Report'} - Report Card Comments` },
      {
        t: 'subtitle',
        text: `${comments.length} student${comments.length === 1 ? '' : 's'}  |  ${input.tone === 'warm' ? 'Warm' : 'Formal'} tone`,
      },
      {
        t: 'table',
        head: ['Student', 'Level', 'Comment'],
        rows: comments.map((c) => [c.student.name, LEVEL_LABEL[c.student.level], c.options[0]]),
        widths: [1, 0.9, 4.5],
      },
      ...(n > 1
        ? ([
            { t: 'h', text: 'Alternative versions' },
            ...comments.flatMap((c) => [
              { t: 'p', text: c.student.name, bold: true } as const,
              { t: 'ol', items: c.options.slice(1) } as const,
            ]),
          ] as ToolDoc['blocks'])
        : []),
    ],
  };
  return { doc, comments };
}
