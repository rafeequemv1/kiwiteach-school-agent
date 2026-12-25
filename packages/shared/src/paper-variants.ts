import type { BankQuestion } from './question-bank';

/**
 * Paper sets: each set shows the test's questions in its own order (shuffled
 * within each subject, so subject sections stay together) and, optionally,
 * each question's options in its own order. Pure functions, so the answer
 * mapping is tested on its own; the API stores what makeVariant returns.
 */

export interface VariantInput {
  id: string;
  /** Questions are shuffled only among others with the same group (the subject). */
  group: string;
  options: readonly string[];
  kind: BankQuestion['kind'];
}

export interface VariantOrder {
  questionOrder: string[];
  /** Question id -> option order: position on the paper -> original option index. */
  optionOrders: Record<string, number[]>;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small seeded generator (the old app's), so a seed always gives the same set. */
function seededRandom(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

/** Fisher-Yates over 0..n-1. */
export function shuffledIndexes(n: number, seed: string): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  const random = seededRandom(seed);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}

const isIdentity = (order: readonly number[]) => order.every((v, i) => v === i);

/**
 * Options that point at other options ("all of the above", "both A and B")
 * or a fixed assertion-reason scale keep their order.
 */
const REFERS_TO_OPTIONS =
  /\b(all|none|both|neither)\s+(of\s+)?(the\s+)?(above|these|a|b|c|d|\(?[a-d1-4]\)?)\b|\b(option|options)\s*\(?[a-d1-4]\)?|\(?[a-d1-4]\)?\s+(and|&|or)\s+\(?[a-d1-4]\)?\b/i;

export function canShuffleOptions(q: Pick<VariantInput, 'options' | 'kind'>): boolean {
  if (q.kind === 'assertion' || q.options.length < 2) return false;
  return !q.options.some((o) => REFERS_TO_OPTIONS.test(o));
}

/** One set's order. Tries a few seeds so a shuffled set does not come out unchanged. */
export function makeVariant(
  questions: readonly VariantInput[],
  seed: string,
  shuffleOptions: boolean,
): VariantOrder {
  const groups: { key: string; ids: string[] }[] = [];
  for (const q of questions) {
    const last = groups.find((g) => g.key === q.group);
    if (last) last.ids.push(q.id);
    else groups.push({ key: q.group, ids: [q.id] });
  }
  let questionOrder: string[] = [];
  for (let attempt = 0; attempt < 8; attempt += 1) {
    questionOrder = groups.flatMap((g, gi) =>
      shuffledIndexes(g.ids.length, `${seed}:${attempt}:${gi}`).map((i) => g.ids[i] as string),
    );
    if (questions.length < 2 || questionOrder.some((id, i) => id !== questions[i]?.id)) break;
  }
  const optionOrders: Record<string, number[]> = {};
  if (shuffleOptions) {
    for (const q of questions) {
      if (!canShuffleOptions(q)) continue;
      let order = shuffledIndexes(q.options.length, `${seed}:options:${q.id}`);
      if (isIdentity(order)) order = shuffledIndexes(q.options.length, `${seed}:options2:${q.id}`);
      if (!isIdentity(order)) optionOrders[q.id] = order;
    }
  }
  return { questionOrder, optionOrders };
}

/** A valid option order for `n` options: each index 0..n-1 once. */
export function isPermutation(order: readonly number[], n: number): boolean {
  return order.length === n && new Set(order).size === n && order.every((i) => i >= 0 && i < n);
}

type Printable = Pick<
  BankQuestion,
  'id' | 'options' | 'correctIndex' | 'acceptedOptions' | 'optionImageUrls'
>;

/** One question with its options in `order`; the correct answer and option pictures follow. */
export function permuteOptions<Q extends Printable>(q: Q, order: readonly number[] | undefined): Q {
  if (!order || !isPermutation(order, q.options.length)) return q;
  const newIndex = new Map(order.map((original, position) => [original, position]));
  const images: Record<string, string> = {};
  for (const [key, url] of Object.entries(q.optionImageUrls)) {
    const [head, ...rest] = key.split(':');
    const original = Number(head);
    const moved = Number.isInteger(original) ? newIndex.get(original) : undefined;
    images[moved === undefined ? key : [String(moved), ...rest].join(':')] = url;
  }
  return {
    ...q,
    options: order.map((i) => q.options[i] as string),
    correctIndex: q.correctIndex === null ? null : (newIndex.get(q.correctIndex) ?? null),
    ...(q.acceptedOptions && {
      acceptedOptions: q.acceptedOptions.map((set) =>
        set.map((i) => newIndex.get(i) ?? i).sort((a, b) => a - b),
      ),
    }),
    optionImageUrls: images,
  };
}

/**
 * The test's questions as one set prints them. Questions added to the test
 * after the set was made come last, in the test's order; removed ones drop out.
 */
export function applyVariant<Q extends Printable>(
  questions: readonly Q[],
  variant: VariantOrder | undefined,
): Q[] {
  if (!variant) return [...questions];
  const byId = new Map(questions.map((q) => [q.id, q]));
  const seen = new Set<string>();
  const ordered: Q[] = [];
  for (const id of variant.questionOrder) {
    const q = byId.get(id);
    if (q && !seen.has(id)) {
      seen.add(id);
      ordered.push(q);
    }
  }
  for (const q of questions) if (!seen.has(q.id)) ordered.push(q);
  return ordered.map((q) => permuteOptions(q, variant.optionOrders[q.id]));
}
