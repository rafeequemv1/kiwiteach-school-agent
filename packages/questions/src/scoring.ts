/**
 * Marking of past papers whose questions are more than "one right option, +4/−1"
 * (JEE Advanced): several correct options with part marks, typed numbers,
 * matching grids, papers whose key accepts more than one answer, and questions
 * the exam office gave to everyone or cancelled.
 *
 * Stored in the question store without new columns: `answer` holds the key
 * (StoredAnswer) and `meta.scoring` the paper's marks (StoredMarks). A question
 * without meta.scoring is marked the usual way (+4 / −1).
 */

export type ScoringKind = 'single' | 'multi' | 'number' | 'matrix';

export interface Scoring {
  kind: ScoringKind;
  /** Marks for a right answer, and for a wrong one (0 or below). */
  full: number;
  wrong: number;
  /** One mark for each right option chosen, when no wrong one is. */
  perOption?: boolean;
  /** A grid marked row by row: marks for a right row and for a wrong one. */
  row?: { right: number; wrong: number };
  /** Accepted sets of options (indices), best first: single and multi. */
  keys?: number[][];
  /** Accepted numbers, as inclusive ranges. */
  ranges?: [number, number][];
  /** For each row of the grid, the accepted sets of columns. */
  rows?: number[][][];
  /** The grid's column names, e.g. P, Q, R, S, T. */
  columns?: string[];
  /** The grid's row names: A, B, C, D unless the paper says otherwise. */
  rowNames?: string[];
  /** The official file prints no marks for this paper: these are ours. */
  plain?: boolean;
  /** Everyone got the marks, the question was cancelled, or it is drawn on paper and not marked here. */
  given?: 'all' | 'cancelled' | 'drawing';
}

/** What a student gave: options, a typed number, or the columns chosen in each row. */
export type PaperAnswer = { picks: number[] } | { value: string } | { rows: number[][] };

export type MarkState = 'correct' | 'partial' | 'wrong' | 'skipped' | 'given';
export interface Mark {
  state: MarkState;
  marks: number;
  max: number;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isIndexList = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((n) => Number.isInteger(n) && n >= 0);
const isRange = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

function parse(json: string | null): unknown {
  try {
    return JSON.parse(json ?? 'null');
  } catch {
    return null;
  }
}

const KINDS: Record<string, ScoringKind> = {
  mcq_single: 'single',
  mcq_multi: 'multi',
  numeric: 'number',
  match: 'matrix',
};

/** The accepted options or numbers in a stored answer; empty when it has none that can be read. */
export function storedKey(
  kind: ScoringKind,
  answer: string | null,
): Pick<Scoring, 'keys' | 'ranges'> {
  const a = parse(answer);
  const key = isObject(a) ? a : {};
  if (kind === 'number') {
    const ranges = Array.isArray(key.ranges) ? key.ranges.filter(isRange) : [];
    return ranges.length > 0 ? { ranges } : {};
  }
  const sets = Array.isArray(key.accepted) ? key.accepted.filter(isIndexList) : [];
  if (sets.length > 0) return { keys: sets };
  if (isIndexList(key.indices)) return { keys: [key.indices] };
  if (typeof key.index === 'number') return { keys: [[key.index]] };
  return {};
}

/** The stored question's marking, or null when it is marked the usual way or its key is unreadable. */
export function scoringOf(
  questionType: string,
  answer: string | null,
  meta: string,
): Scoring | null {
  const m = parse(meta);
  const marks = isObject(m) ? m.scoring : null;
  if (!isObject(marks) || typeof marks.full !== 'number') return null;
  const kind = KINDS[typeof marks.kind === 'string' ? marks.kind : questionType] ?? null;
  if (!kind) return null;
  const out: Scoring = {
    kind,
    full: marks.full,
    wrong: typeof marks.wrong === 'number' ? Math.min(0, marks.wrong) : 0,
  };
  if (marks.plain === true) out.plain = true;
  if (marks.per_option === true) out.perOption = true;
  if (isObject(marks.row) && typeof marks.row.right === 'number') {
    out.row = { right: marks.row.right, wrong: Number(marks.row.wrong) || 0 };
  }
  if (marks.given === 'all' || marks.given === 'cancelled' || marks.given === 'drawing') {
    out.given = marks.given;
  }

  if (kind === 'matrix') {
    const a = parse(answer);
    const key = isObject(a) ? a : {};
    const columns = Array.isArray(marks.columns) ? marks.columns.map(String) : [];
    out.columns = columns;
    out.rowNames = Array.isArray(marks.rows) ? marks.rows.map(String) : ['A', 'B', 'C', 'D'];
    const rows = Array.isArray(key.rows)
      ? key.rows.map((r) => (Array.isArray(r) ? r.filter(isIndexList) : []))
      : [];
    if (rows.length > 0 && rows.every((r) => r.length > 0)) out.rows = rows;
  } else {
    Object.assign(out, storedKey(kind, answer));
  }
  return out;
}

const sameSet = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** A typed number, or null when it is not one ("-", "", "1.2.3"). */
export function typedNumber(value: string): number | null {
  const s = value.trim().replace('−', '-');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

export function isAnswered(answer: PaperAnswer | undefined): boolean {
  if (!answer) return false;
  if ('picks' in answer) return answer.picks.length > 0;
  if ('value' in answer) return typedNumber(answer.value) !== null;
  return answer.rows.some((r) => r.length > 0);
}

/** Whether one row of a grid is right. */
export const rowIsRight = (accepted: readonly number[][] | undefined, given: readonly number[]) =>
  (accepted ?? []).some((set) => sameSet(set, given));

/** One question's marks, by the paper's own rules. */
export function markAnswer(s: Scoring, answer: PaperAnswer | undefined): Mark {
  if (s.given === 'cancelled' || s.given === 'drawing') return { state: 'given', marks: 0, max: 0 };
  if (s.given === 'all') return { state: 'given', marks: s.full, max: s.full };
  const max = s.full;
  const skipped: Mark = { state: 'skipped', marks: 0, max };
  const right: Mark = { state: 'correct', marks: s.full, max };
  const wrong: Mark = { state: 'wrong', marks: s.wrong, max };
  if (!answer || !isAnswered(answer)) return skipped;

  if (s.kind === 'number') {
    if (!('value' in answer) || !s.ranges) return skipped;
    const x = typedNumber(answer.value) as number;
    return s.ranges.some(([lo, hi]) => x >= lo - 1e-9 && x <= hi + 1e-9) ? right : wrong;
  }

  if (s.kind === 'matrix') {
    if (!('rows' in answer) || !s.rows) return skipped;
    const given = s.rows.map((_, i) => answer.rows[i] ?? []);
    const ok = s.rows.map((accepted, i) => rowIsRight(accepted, given[i] ?? []));
    if (ok.every(Boolean)) return right;
    if (!s.row) return wrong;
    const { right: r, wrong: w } = s.row;
    const marks = ok.reduce(
      (sum, good, i) => sum + (good ? r : (given[i] ?? []).length > 0 ? w : 0),
      0,
    );
    return { state: ok.some(Boolean) ? 'partial' : 'wrong', marks, max };
  }

  if (!('picks' in answer) || !s.keys) return skipped;
  const { picks } = answer;
  if (s.keys.some((k) => sameSet(k, picks))) return right;
  if (s.kind === 'multi' && s.perOption) {
    // Fewer than all the right options, and no wrong one: a mark each.
    if (s.keys.some((k) => picks.every((p) => k.includes(p)))) {
      return { state: 'partial', marks: Math.min(picks.length, s.full - 1), max };
    }
  }
  return wrong;
}

const trim = (n: number) => String(Number(n.toFixed(4)));

/** The accepted answer in words for a typed number: "5", "3.9 to 4.1", "0.5 or 0.75". */
export function numberKeyText(ranges: readonly [number, number][] | undefined): string {
  return (ranges ?? [])
    .map(([lo, hi]) => (lo === hi ? trim(lo) : `${trim(lo)} to ${trim(hi)}`))
    .join(' or ');
}

/** A question's answer as the school app holds it (BankQuestion): one option, sets of options, or numbers. */
export interface KnownAnswer {
  correctIndex: number | null;
  acceptedOptions?: readonly (readonly number[])[] | undefined;
  acceptedNumbers?: readonly [number, number][] | undefined;
}

const letters = (set: readonly number[]) =>
  [...set]
    .sort((a, b) => a - b)
    .map((i) => String.fromCharCode(65 + i))
    .join(', ');

/** The right answer in words: "B", "A, C" or "3.9 to 4.1"; null when it is not known. */
export function answerText(q: KnownAnswer): string | null {
  if (q.acceptedNumbers?.length) return numberKeyText(q.acceptedNumbers);
  if (q.acceptedOptions?.length) return q.acceptedOptions.map(letters).join(' or ');
  return q.correctIndex === null ? null : letters([q.correctIndex]);
}

export const hasAnswer = (q: KnownAnswer): boolean => answerText(q) !== null;
