import type { Answers, AnswerValue } from '@kiwiteach/shared';

/**
 * Per-student option order for exams with shuffle_options (decision 0008).
 * Each attempt gets its own order for every question, derived from a secret
 * seed so it is the same every time the attempt loads (and in its review) but
 * cannot be worked out by students. The student sends answers as the indexes
 * they saw; they are mapped back to the published order before they are
 * stored, so the answer key, grading and teachers' results never change.
 *
 * An order is "shown index → published index": order[2] = 0 means the third
 * option on the student's screen is the paper's first option.
 */

export type OptionOrders = Record<string, number[]>;

/** The attempt's seed: HMAC-SHA256 of its exam, student and try under the server secret. */
export async function optionSeed(
  secret: string,
  examId: string,
  userId: string,
  attemptNo: number,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`exam-options:${examId}:${userId}:${attemptNo}`),
  );
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A 32-bit hash of a string (FNV-1a), to start the generator. */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small deterministic generator in [0, 1). */
function generator(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One question's order for this seed: a Fisher–Yates shuffle of 0..n-1. */
export function optionPermutation(seed: string, questionId: string, n: number): number[] {
  const next = generator(hash32(`${seed}:${questionId}`));
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}

export function optionOrders(
  seed: string,
  paper: readonly { id: string; options: readonly unknown[] }[],
): OptionOrders {
  return Object.fromEntries(
    paper.map((q) => [q.id, optionPermutation(seed, q.id, q.options.length)]),
  );
}

/** Answers as the student saw them → in the published order. Unknown indexes are dropped. */
export function toPublished(answers: Answers, orders: OptionOrders): Answers {
  const out: Answers = {};
  for (const [id, shown] of Object.entries(answers)) {
    const order = orders[id];
    // A typed number has no options to put back.
    if (!order || typeof shown === 'string') {
      out[id] = shown;
    } else if (typeof shown === 'number') {
      const published = order[shown];
      if (published !== undefined) out[id] = published;
    } else {
      out[id] = shown.flatMap((i) => order[i] ?? []).sort((a, b) => a - b);
    }
  }
  return out;
}

/** One published index → where the student saw it. */
export function shownIndex(order: readonly number[] | undefined, published: number): number {
  if (!order) return published;
  const at = order.indexOf(published);
  return at < 0 ? published : at;
}

/** Several published indexes → where the student saw them, in their order. */
export const shownSet = (order: readonly number[] | undefined, published: readonly number[]) =>
  published.map((i) => shownIndex(order, i)).sort((a, b) => a - b);

/** One answer in the published order → as this student sees it. */
export function shownAnswer(order: readonly number[] | undefined, value: AnswerValue): AnswerValue {
  if (typeof value === 'string') return value;
  return typeof value === 'number' ? shownIndex(order, value) : shownSet(order, value);
}

/** Answers in the published order → as this student sees them. */
export function toShown(answers: Answers, orders: OptionOrders): Answers {
  const out: Answers = {};
  for (const [id, published] of Object.entries(answers)) {
    out[id] = shownAnswer(orders[id], published);
  }
  return out;
}

/** Option picture keys: "2" or "2:1" (extra pictures), or a letter "C". */
function remapImages(images: Record<string, string>, order: readonly number[]) {
  const out: Record<string, string> = {};
  for (const [key, url] of Object.entries(images)) {
    const [head, ...rest] = key.split(':');
    const letter = 'ABCDEFGHIJ'.indexOf((head ?? '').trim().toUpperCase());
    const n = /^\d+$/.test(head ?? '') ? Number(head) : letter;
    if (n < 0) {
      out[key] = url;
      continue;
    }
    out[[shownIndex(order, n), ...rest].join(':')] = url;
  }
  return out;
}

/** A question with its options (and their pictures) in this student's order. */
export function inShownOrder<
  Q extends { options: string[]; optionImageUrls: Record<string, string> },
>(q: Q, order: readonly number[] | undefined): Q {
  if (!order || order.length !== q.options.length) return q;
  return {
    ...q,
    options: order.map((published) => q.options[published] as string),
    optionImageUrls: remapImages(q.optionImageUrls, order),
  };
}
