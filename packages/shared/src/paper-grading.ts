import { applyVariant, isPermutation, type VariantOrder } from './paper-variants';
import { type BankQuestion, isWideKind } from './question-bank';

/**
 * Grading filled OMR sheets of a class test (decision 0020). Pure functions,
 * shared by the print (which numbers questions) and the API (which grades),
 * so a sheet's question 7 is the same question on paper and in the key.
 *
 * Answers are one character per printed question: A to D, '-' for blank and
 * '*' for two or more marks (graded as wrong, as the paper's instructions say).
 */

export const OMR_CHOICES = ['A', 'B', 'C', 'D'] as const;
export const BLANK = '-';
export const MULTI = '*';
/** Most questions one sheet set can carry; a test may have 300. */
export const MAX_ANSWERS = 300;
export const ANSWERS_PATTERN = /^[ABCD*-]*$/;

export interface Marking {
  correct: number;
  wrong: number;
  blank: number;
}
export const DEFAULT_MARKING: Marking = { correct: 4, wrong: -1, blank: 0 };

type SectionBy = 'none' | 'subject' | 'chapter';
type Orderable = Pick<
  BankQuestion,
  'id' | 'options' | 'correctIndex' | 'acceptedOptions' | 'optionImageUrls'
> & {
  kind?: BankQuestion['kind'];
  subjectName: string | null;
  chapterName: string | null;
};

function sectionKey(q: Orderable, by: SectionBy): string {
  if (by === 'subject') return q.subjectName ?? '';
  if (by === 'chapter') return q.chapterName ?? '';
  return '';
}

/**
 * The set's questions as printed: the set's order, then gathered by section
 * when the layout has sections (in the order each section first appears).
 */
export function printOrder<Q extends Orderable>(
  questions: readonly Q[],
  variant: VariantOrder | undefined,
  sections: SectionBy,
): Q[] {
  const ordered = applyVariant(questions, variant);
  const keys: string[] = [];
  for (const q of ordered) {
    const key = sectionKey(q, sections);
    if (!keys.includes(key)) keys.push(key);
  }
  return keys.flatMap((k) => ordered.filter((q) => sectionKey(q, sections) === k));
}

/** One printed question of a set: which test question it is and its answer on this set. */
export interface KeyItem {
  questionId: string;
  /** Correct option on this set's paper; null when the question has no answer. */
  correctIndex: number | null;
  subject: string;
  /** Position on this set's paper -> original option index (identity when not shuffled). */
  original: number[];
  /** Answered with a number or several options: a sheet of A to D cannot mark it. */
  unmarked?: true;
}

/** Numbers (from 1) of the questions a sheet cannot mark, in the key's order. */
export const unmarkedNumbers = (key: readonly KeyItem[]): number[] =>
  key.flatMap((item, i) => (item.unmarked ? [i + 1] : []));

/** The answer key of one set, in printed order. */
export function answerKey(
  questions: readonly Orderable[],
  variant: VariantOrder | undefined,
  sections: SectionBy,
): KeyItem[] {
  return printOrder(questions, variant, sections).map((q) => {
    const order = variant?.optionOrders[q.id];
    return {
      questionId: q.id,
      correctIndex: q.correctIndex,
      subject: q.subjectName ?? '',
      original:
        order && isPermutation(order, q.options.length) ? [...order] : q.options.map((_, i) => i),
      ...(isWideKind(q.kind) && { correctIndex: null, unmarked: true as const }),
    };
  });
}

/** One answer cell from a spreadsheet: a letter, an option number, blank, or several marks. */
export function answerCell(raw: string): string | null {
  const v = raw.trim().toUpperCase().replace(/^'+/, '');
  if (v === '' || v === '-' || v === '.' || v === '0' || v === 'X' || v === 'BLANK' || v === 'NA')
    return BLANK;
  if (v === '*') return MULTI;
  const letters = v.replace(/[\s,/&;+|]+/g, '');
  if (/^[A-D]+$/.test(letters)) return new Set(letters).size > 1 ? MULTI : (letters[0] as string);
  if (/^[1-4]+$/.test(letters)) {
    return new Set(letters).size > 1 ? MULTI : String.fromCharCode(64 + Number(letters[0]));
  }
  return null;
}

/**
 * A whole answers string ("ABDC-A*B", or "A,B,,D"). Separated cells are read
 * one by one; otherwise each character is one question. Null when unreadable.
 */
export function answersString(raw: string): string | null {
  const text = raw.trim();
  const cells = /[,;|\t]/.test(text) ? text.split(/[,;|\t]/) : [...text.replace(/\s+/g, '')];
  let out = '';
  for (const cell of cells) {
    const mark = answerCell(cell);
    if (mark === null) return null;
    out += mark;
  }
  return out.replace(/-+$/, '');
}

export interface Tally {
  correct: number;
  wrong: number;
  unattempted: number;
}

export interface Graded {
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  blank: number;
  multi: number;
  /** Subject name -> tally, for reports (double marks count as wrong). */
  subjects: Record<string, Tally>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Grades one sheet against its set's key. Questions without an answer earn nothing. */
export function grade(key: readonly KeyItem[], answers: string, marking: Marking): Graded {
  const out: Graded = {
    score: 0,
    maxScore: 0,
    correct: 0,
    wrong: 0,
    blank: 0,
    multi: 0,
    subjects: {},
  };
  key.forEach((item, i) => {
    if (item.correctIndex === null) return;
    out.maxScore += marking.correct;
    const mark = answers[i] ?? BLANK;
    const tally = out.subjects[item.subject] ?? { correct: 0, wrong: 0, unattempted: 0 };
    out.subjects[item.subject] = tally;
    if (mark === BLANK) {
      out.blank += 1;
      tally.unattempted += 1;
      out.score += marking.blank;
    } else if (mark === MULTI) {
      out.multi += 1;
      tally.wrong += 1;
      out.score += marking.wrong;
    } else if (mark.charCodeAt(0) - 65 === item.correctIndex) {
      out.correct += 1;
      tally.correct += 1;
      out.score += marking.correct;
    } else {
      out.wrong += 1;
      tally.wrong += 1;
      out.score += marking.wrong;
    }
  });
  out.score = round2(out.score);
  out.maxScore = round2(out.maxScore);
  return out;
}

export interface SheetQuestionStat {
  questionId: string;
  /** Number in the test's own order (set A). */
  number: number;
  /** Correct option in the test's own order; null without an answer. */
  correctIndex: number | null;
  correct: number;
  wrong: number;
  blank: number;
  multi: number;
  /** How many picked each option, by the test's own option order. */
  picks: number[];
}

/**
 * Per-question counts across sheets of any set, reported against the test's
 * own numbering and option order (shuffled sets are mapped back).
 */
export function questionStats(
  testKey: readonly KeyItem[],
  sheets: readonly { key: readonly KeyItem[]; answers: string }[],
): SheetQuestionStat[] {
  const stats = new Map<string, SheetQuestionStat>();
  testKey.forEach((item, i) => {
    if (item.unmarked) return;
    stats.set(item.questionId, {
      questionId: item.questionId,
      number: i + 1,
      correctIndex: item.correctIndex,
      correct: 0,
      wrong: 0,
      blank: 0,
      multi: 0,
      picks: item.original.map(() => 0),
    });
  });
  for (const sheet of sheets) {
    sheet.key.forEach((item, i) => {
      const stat = stats.get(item.questionId);
      if (!stat) return;
      const mark = sheet.answers[i] ?? BLANK;
      if (mark === BLANK) stat.blank += 1;
      else if (mark === MULTI) stat.multi += 1;
      else {
        const position = mark.charCodeAt(0) - 65;
        const original = item.original[position];
        if (original !== undefined) stat.picks[original] = (stat.picks[original] ?? 0) + 1;
        if (position === item.correctIndex) stat.correct += 1;
        else stat.wrong += 1;
      }
    });
  }
  return [...stats.values()];
}

/** Roll numbers compared loosely: case, spaces and leading zeros of a number do not matter. */
export function rollKey(roll: string): string {
  const v = roll.trim().toUpperCase().replace(/\s+/g, '');
  return /^\d+$/.test(v) ? v.replace(/^0+(?=\d)/, '') : v;
}
