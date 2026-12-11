import type { Answers, ExamScore, SubjectTally } from '@kiwiteach/shared';

/** Exam grading. Pure, so tests can check it without a database. */

export interface Marking {
  correct: number;
  wrong: number;
}

/** Question id → index of the right option. */
export type AnswerKey = Readonly<Record<string, number>>;

/** Scores `answers` against `key`; answers to questions not in the key are ignored. */
export function grade(key: AnswerKey, answers: Answers, marking: Marking): ExamScore {
  let correct = 0;
  let wrong = 0;
  const ids = Object.keys(key);
  for (const id of ids) {
    const chosen = answers[id];
    if (chosen === undefined) continue;
    if (chosen === key[id]) correct++;
    else wrong++;
  }
  return {
    score: correct * marking.correct - wrong * marking.wrong,
    maxScore: ids.length * marking.correct,
    correct,
    wrong,
    unattempted: ids.length - correct - wrong,
  };
}

/** Right, wrong and blank per subject; questions without a subject are left out. */
export function bySubject(
  key: AnswerKey,
  answers: Answers,
  subjects: Readonly<Record<string, string | null>>,
): Record<string, SubjectTally> {
  const out: Record<string, SubjectTally> = {};
  for (const id of Object.keys(key)) {
    const subject = subjects[id];
    if (!subject) continue;
    const t = out[subject] ?? { correct: 0, wrong: 0, unattempted: 0 };
    out[subject] = t;
    const chosen = answers[id];
    if (chosen === undefined) t.unattempted++;
    else if (chosen === key[id]) t.correct++;
    else t.wrong++;
  }
  return out;
}

/** Keeps only answers to the exam's questions with a valid option index. */
export function cleanAnswers(answers: Answers, optionCounts: Readonly<Record<string, number>>) {
  const clean: Answers = {};
  for (const [id, chosen] of Object.entries(answers)) {
    const options = optionCounts[id];
    if (options !== undefined && chosen < options) clean[id] = chosen;
  }
  return clean;
}

/** A fair shuffle (Fisher–Yates) with the platform's random source. */
export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** A uniform random integer in [0, n), without modulo bias. */
export function randomBelow(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0] as number;
    if (v < limit) return v % n;
  }
}
