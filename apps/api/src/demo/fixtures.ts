/**
 * The sample school every demo starts with, after the old app's demo
 * institute (src/features/demo-mode/demoData.ts there): two NEET classes,
 * their students, and two graded weekly tests. Made-up people only. The same
 * numbers every time, so the demo assistant's answers (model.ts) match the
 * reports.
 */

export const DEMO_SCHOOL_NAME = 'KiwiTeach Demo Institute';
export const DEMO_TEACHER_NAME = 'Demo teacher';

export interface DemoClass {
  key: string;
  name: string;
  students: readonly string[];
}

export const DEMO_CLASSES: readonly DemoClass[] = [
  {
    key: 'a',
    name: '11 NEET Alpha',
    students: [
      'Aanya Sharma',
      'Rohan Mehta',
      'Priya Nair',
      'Arjun Patel',
      'Sneha Reddy',
      'Vikram Singh',
      'Kavya Iyer',
      'Aditya Bose',
    ],
  },
  {
    key: 'b',
    name: '12 NEET Beta',
    students: [
      'Meera Krishnan',
      'Dev Malhotra',
      'Ananya Gupta',
      'Kabir Joshi',
      'Isha Desai',
      'Rahul Khan',
      'Diya Chopra',
      'Nikhil Banerjee',
    ],
  },
];

export interface DemoExam {
  key: string;
  name: string;
  /** Days before the demo started that it opened. */
  daysAgo: number;
  questionCount: number;
  subjects: readonly string[];
}

export const DEMO_EXAMS: readonly DemoExam[] = [
  {
    key: 'w1',
    name: 'Weekly Test 1: Physics and Chemistry',
    daysAgo: 10,
    questionCount: 20,
    subjects: ['Physics', 'Chemistry'],
  },
  {
    key: 'w2',
    name: 'Weekly Test 2: Biology',
    daysAgo: 3,
    questionCount: 20,
    subjects: ['Biology'],
  },
];

export const MARKS_CORRECT = 4;
export const MARKS_WRONG = 1;

export interface DemoResult {
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  subjects: Record<string, { correct: number; wrong: number; unattempted: number }>;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** One student's result in one test: the same every time. */
export function demoResult(student: string, exam: DemoExam): DemoResult {
  const h = hash(`${student}/${exam.key}`);
  const n = exam.questionCount;
  const correct = 6 + (h % (n - 6));
  const wrong = Math.min(n - correct, (h >>> 5) % 5);
  const unattempted = n - correct - wrong;
  const subjects: DemoResult['subjects'] = {};
  const per = n / exam.subjects.length;
  let c = correct;
  let w = wrong;
  exam.subjects.forEach((subject, i) => {
    const last = i === exam.subjects.length - 1;
    const sc = last ? c : Math.min(c, Math.round(correct / exam.subjects.length));
    const sw = last ? w : Math.min(w, Math.floor(wrong / exam.subjects.length));
    subjects[subject] = { correct: sc, wrong: sw, unattempted: per - sc - sw };
    c -= sc;
    w -= sw;
  });
  return {
    correct,
    wrong,
    unattempted,
    score: correct * MARKS_CORRECT - wrong * MARKS_WRONG,
    subjects,
  };
}

/** Each class's average percentage in each test, for the demo assistant. */
export function classAverages(): { className: string; exam: string; percent: number }[] {
  return DEMO_CLASSES.flatMap((k) =>
    DEMO_EXAMS.map((e) => {
      const total = k.students.reduce((sum, s) => sum + demoResult(s, e).score, 0);
      const max = k.students.length * e.questionCount * MARKS_CORRECT;
      return { className: k.name, exam: e.name, percent: Math.round((100 * total) / max) };
    }),
  );
}

/** Students by their average percentage across both tests, lowest first. */
export function studentsByAverage(): { name: string; className: string; percent: number }[] {
  return DEMO_CLASSES.flatMap((k) =>
    k.students.map((name) => {
      const got = DEMO_EXAMS.reduce((sum, e) => sum + demoResult(name, e).score, 0);
      const max = DEMO_EXAMS.reduce((sum, e) => sum + e.questionCount * MARKS_CORRECT, 0);
      return { name, className: k.name, percent: Math.round((100 * got) / max) };
    }),
  ).sort((a, b) => a.percent - b.percent);
}
