import { type Mark, markAnswer, type Scoring, typedNumber } from '@kiwiteach/questions/scoring';
import type { Answers, AnswerValue, ExamScore, SubjectTally } from '@kiwiteach/shared';

/** Exam grading. Pure, so tests can check it without a database. */

export interface Marking {
  correct: number;
  wrong: number;
}

/** The right answer: one option's index, the sets of options that are right, or accepted numbers. */
export type KeyEntry = number | { options: number[][] } | { numbers: [number, number][] };
/** Question id → its right answer. */
export type AnswerKey = Readonly<Record<string, KeyEntry>>;
/** How a question is answered, when not with one option. */
export type AnswerKinds = Readonly<Record<string, 'numeric' | 'multi'>>;

/** From this many marks on, some of the right options earn a mark each. */
const PART_MARKS_FROM = 4;

/**
 * One question's marks with the exam's own marking. Several-right questions:
 * any wrong option is wrong; only some of the right ones earn 1 mark each
 * (always less than full), or nothing in an exam of fewer than 4 marks.
 */
export function markOne(
  entry: KeyEntry,
  answer: AnswerValue | undefined,
  marking: Marking,
): Omit<Mark, 'max'> {
  if (answer === undefined) return { state: 'skipped', marks: 0 };
  const base = { full: marking.correct, wrong: 0 - marking.wrong };
  const scoring: Scoring =
    typeof entry === 'number'
      ? { ...base, kind: 'single', keys: [[entry]] }
      : 'options' in entry
        ? { ...base, kind: 'multi', keys: entry.options, perOption: true }
        : { ...base, kind: 'number', ranges: entry.numbers };
  const given =
    typeof answer === 'string'
      ? { value: answer }
      : { picks: typeof answer === 'number' ? [answer] : answer };
  const { state, marks } = markAnswer(scoring, given);
  return { state, marks: state === 'partial' && marking.correct < PART_MARKS_FROM ? 0 : marks };
}

/** Scores `answers` against `key`; answers to questions not in the key are ignored. */
export function grade(key: AnswerKey, answers: Answers, marking: Marking): ExamScore {
  const count = { correct: 0, partial: 0, wrong: 0, skipped: 0, given: 0 };
  let score = 0;
  const ids = Object.keys(key);
  for (const id of ids) {
    const mark = markOne(key[id] as KeyEntry, answers[id], marking);
    count[mark.state]++;
    score += mark.marks;
  }
  return {
    score,
    maxScore: ids.length * marking.correct,
    correct: count.correct,
    wrong: count.wrong,
    unattempted: ids.length - count.correct - count.wrong - count.partial,
    ...(count.partial > 0 && { partial: count.partial }),
  };
}

/** Right, wrong and blank per subject; questions without a subject are left out. */
export function bySubject(
  key: AnswerKey,
  answers: Answers,
  subjects: Readonly<Record<string, string | null>>,
): Record<string, SubjectTally> {
  const out: Record<string, SubjectTally> = {};
  for (const [id, entry] of Object.entries(key)) {
    const subject = subjects[id];
    if (!subject) continue;
    const t = out[subject] ?? { correct: 0, wrong: 0, unattempted: 0 };
    out[subject] = t;
    // Only right, partly right or wrong matters here, not the marks.
    const { state } = markOne(entry, answers[id], { correct: 1, wrong: 0 });
    if (state === 'correct') t.correct++;
    else if (state === 'partial') t.partial = (t.partial ?? 0) + 1;
    else if (state === 'wrong') t.wrong++;
    else t.unattempted++;
  }
  return out;
}

/**
 * Keeps only answers to the exam's questions in the shape their kind takes:
 * valid option indexes, or a whole number that was typed. Attempts begun
 * before `kinds` existed have one-option questions only.
 */
export function cleanAnswers(
  answers: Answers,
  optionCounts: Readonly<Record<string, number>>,
  kinds: AnswerKinds = {},
) {
  const clean: Answers = {};
  for (const [id, given] of Object.entries(answers)) {
    const options = optionCounts[id];
    if (options === undefined) continue;
    if (kinds[id] === 'numeric') {
      if (typeof given === 'string' && typedNumber(given) !== null) clean[id] = given;
    } else if (kinds[id] === 'multi') {
      if (!Array.isArray(given)) continue;
      const picks = [...new Set(given)].filter((i) => i < options).sort((a, b) => a - b);
      if (picks.length > 0) clean[id] = picks;
    } else if (typeof given === 'number' && given < options) clean[id] = given;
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
