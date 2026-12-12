import type { Bindings } from '../env';

/**
 * Text embeddings on Workers AI, and the vector maths the admin tools need:
 * float32 blobs, cosine similarity and a two-component PCA. Vectors are
 * normalised to length 1 before they are stored, so cosine is a dot product.
 */

export const EMBEDDING_MODEL = '@cf/baai/bge-base-en-v1.5';
export const EMBEDDING_DIMS = 768;
/** Micro-dollars per million input tokens, on the high side of Workers AI's price. */
const PRICE_PER_MILLION = 70_000;
/** Workers AI takes up to 100 texts a call; the model reads about 512 tokens of each. */
export const MAX_TEXTS = 100;
const MAX_CHARS = 2000;

export interface Embedder {
  readonly model: string;
  embed(texts: readonly string[]): Promise<Float32Array[]>;
}

/** Cost in whole micro-dollars (at least 1) of embedding `texts`. */
export function embeddingCost(texts: readonly string[]): number {
  const tokens = texts.reduce((n, t) => n + Math.ceil(t.length / 4), 0);
  return Math.max(1, Math.ceil((tokens * PRICE_PER_MILLION) / 1_000_000));
}

type RunAi = { run(model: string, input: unknown): Promise<unknown> };

/** Workers AI, or a deterministic fake for tests and the smoke test (never in production). */
export function embedder(env: Bindings): Embedder {
  if (env.AI_FAKE === '1' && env.APP_ENV !== 'production') return fakeEmbedder;
  return {
    model: EMBEDDING_MODEL,
    async embed(texts) {
      if (texts.length === 0) return [];
      const out = (await (env.AI as unknown as RunAi).run(EMBEDDING_MODEL, {
        text: texts.map((t) => t.slice(0, MAX_CHARS)),
      })) as { data?: number[][] } | null;
      const data = out?.data;
      if (!Array.isArray(data) || data.length !== texts.length) {
        throw new Error('Workers AI sent no embeddings');
      }
      return data.map((v) => normalise(Float32Array.from(v)));
    },
  };
}

/** Words hashed into buckets: texts sharing words get similar vectors. */
export const fakeEmbedder: Embedder = {
  model: EMBEDDING_MODEL,
  async embed(texts) {
    return texts.map((text) => {
      const v = new Float32Array(EMBEDDING_DIMS);
      for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
        let h = 2166136261;
        for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
        const i = (h >>> 0) % EMBEDDING_DIMS;
        v[i] = (v[i] ?? 0) + 1;
      }
      v[0] = (v[0] ?? 0) + 0.01; // never all zeros
      return normalise(v);
    });
  },
};

export function normalise(v: Float32Array): Float32Array {
  let sum = 0;
  for (const x of v) sum += x * x;
  const len = Math.sqrt(sum) || 1;
  for (let i = 0; i < v.length; i++) v[i] = (v[i] ?? 0) / len;
  return v;
}

/** The blob stored in D1: little-endian float32 (Workers run little-endian). */
export const toBlob = (v: Float32Array) =>
  new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));

/** A stored blob back as floats; D1 may return it as bytes or an array of numbers. */
export function fromBlob(blob: ArrayBuffer | Uint8Array | number[]): Float32Array {
  const bytes =
    blob instanceof Uint8Array
      ? blob
      : blob instanceof ArrayBuffer
        ? new Uint8Array(blob)
        : Uint8Array.from(blob);
  const copy = bytes.slice();
  return new Float32Array(copy.buffer, 0, Math.floor(copy.byteLength / 4));
}

export function dot(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += (a[i] as number) * (b[i] as number);
  return s;
}

/** Pairs at or above `threshold`, best first, at most `limit`. */
export function similarPairs(
  vectors: readonly Float32Array[],
  threshold: number,
  limit: number,
): { i: number; j: number; score: number }[] {
  const pairs: { i: number; j: number; score: number }[] = [];
  for (let i = 0; i < vectors.length; i++) {
    const a = vectors[i] as Float32Array;
    for (let j = i + 1; j < vectors.length; j++) {
      const score = dot(a, vectors[j] as Float32Array);
      if (score >= threshold) pairs.push({ i, j, score });
    }
  }
  return pairs.sort((x, y) => y.score - x.score).slice(0, limit);
}

/**
 * The first two principal components by power iteration (no covariance
 * matrix, so it is cheap for a few thousand 768-long vectors). Returns each
 * vector's coordinates and the share of variance the two axes explain.
 */
export function pca2(vectors: readonly Float32Array[]): {
  points: [number, number][];
  explained: number;
} {
  const n = vectors.length;
  if (n === 0) return { points: [], explained: 0 };
  const d = vectors[0]?.length ?? 0;
  const mean = new Float64Array(d);
  for (const v of vectors) for (let k = 0; k < d; k++) mean[k] = (mean[k] ?? 0) + (v[k] ?? 0) / n;
  const rows = vectors.map((v) => {
    const r = new Float64Array(d);
    for (let k = 0; k < d; k++) r[k] = (v[k] ?? 0) - (mean[k] ?? 0);
    return r;
  });
  let total = 0;
  for (const r of rows) for (const x of r) total += x * x;
  const components: Float64Array[] = [];
  const variances: number[] = [];
  for (let c = 0; c < 2; c++) {
    let w: Float64Array = new Float64Array(d).map(
      (_, k) => 1 + ((k * 7919 + c * 104729) % 13) / 13,
    );
    let lambda = 0;
    for (let iter = 0; iter < 60; iter++) {
      const next = new Float64Array(d);
      for (const r of rows) {
        let p = 0;
        for (let k = 0; k < d; k++) p += (r[k] as number) * (w[k] as number);
        for (let k = 0; k < d; k++) next[k] = (next[k] as number) + p * (r[k] as number);
      }
      // Keep it orthogonal to the components already found (deflation).
      for (const prev of components) {
        let p = 0;
        for (let k = 0; k < d; k++) p += (next[k] as number) * (prev[k] as number);
        for (let k = 0; k < d; k++) next[k] = (next[k] as number) - p * (prev[k] as number);
      }
      let len = 0;
      for (const x of next) len += x * x;
      len = Math.sqrt(len);
      if (len === 0) break;
      lambda = len;
      w = next.map((x) => x / len);
    }
    components.push(w);
    variances.push(lambda);
  }
  const points = rows.map((r): [number, number] => {
    const [a, b] = components.map((w) => {
      let p = 0;
      for (let k = 0; k < d; k++) p += (r[k] as number) * (w[k] as number);
      return p;
    });
    return [a ?? 0, b ?? 0];
  });
  const explained =
    total > 0 ? Math.min(1, ((variances[0] ?? 0) + (variances[1] ?? 0)) / total) : 0;
  return { points, explained };
}
