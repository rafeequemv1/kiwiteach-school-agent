import { typedNumber } from '@kiwiteach/questions/scoring';
import { type AnswerValue, MAX_TYPED_NUMBER } from '@kiwiteach/shared';

/** What a student's answer to one question holds, and how a click or a key changes it. */

/** True for a chosen option, several, or a whole typed number (not "-" or "."). */
export function isGiven(value: AnswerValue | null | undefined): value is AnswerValue {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return typedNumber(value) !== null;
  return typeof value === 'number' || value.length > 0;
}

/** The options chosen in an answer. */
export const picksOf = (value: AnswerValue | null | undefined): number[] =>
  typeof value === 'number' ? [value] : Array.isArray(value) ? value : [];

/** Several-option questions: the option chosen, or taken away again; null when none is left. */
export function toggled(value: AnswerValue | null | undefined, option: number): number[] | null {
  const picks = picksOf(value);
  const next = picks.includes(option)
    ? picks.filter((i) => i !== option)
    : [...picks, option].sort((a, b) => a - b);
  return next.length > 0 ? next : null;
}

/** What was typed as a number so far; undefined when the change is not part of one. */
export function typed(text: string): string | null | undefined {
  const v = text.trim().replace('−', '-').replace(',', '.');
  if (v === '') return null;
  return v.length <= MAX_TYPED_NUMBER && /^-?\d*\.?\d*$/.test(v) ? v : undefined;
}

export const flipSign = (value: string): string =>
  value.startsWith('-') ? value.slice(1) : `-${value}`;

const sameSet = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((i) => b.includes(i));

/** The right options to show: the student's own set when the key accepts it, else the first. */
export function rightOptions(
  q: { correctIndex: number | null; acceptedOptions?: number[][] | undefined },
  chosen: AnswerValue | null | undefined,
): number[] {
  const sets = q.acceptedOptions;
  if (sets?.length) return sets.find((s) => sameSet(s, picksOf(chosen))) ?? sets[0] ?? [];
  return q.correctIndex === null ? [] : [q.correctIndex];
}
