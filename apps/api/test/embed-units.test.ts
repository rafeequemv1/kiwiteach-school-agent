import { describe, expect, it } from 'vitest';
import {
  dot,
  fakeEmbedder,
  fromBlob,
  normalise,
  pca2,
  similarPairs,
  toBlob,
} from '../src/ai/embed';
import { embedText, optionList, textHash } from '../src/lib/embeddings';

describe('vector helpers', () => {
  it('stores float32 vectors as blobs and reads them back from any D1 shape', () => {
    const v = normalise(Float32Array.from([3, 4, 0]));
    const blob = toBlob(v);
    expect(blob.byteLength).toBe(12);
    for (const shape of [blob, blob.buffer, Array.from(blob)]) {
      expect(Array.from(fromBlob(shape as Uint8Array))).toEqual(Array.from(v));
    }
    expect(dot(v, v)).toBeCloseTo(1);
  });

  it('finds pairs above a threshold, best first', async () => {
    const [a, b, c] = await fakeEmbedder.embed([
      'the focal length of a lens',
      'the focal length of the lens',
      'mitochondria are the powerhouse of the cell',
    ]);
    const pairs = similarPairs([a, b, c] as Float32Array[], 0.8, 10);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ i: 0, j: 1 });
  });

  it('projects onto the two directions of greatest variance', () => {
    // Points along x vary most, then y; z barely.
    const vs = [
      [10, 1, 0.01],
      [-10, -1, -0.01],
      [5, -2, 0],
      [-5, 2, 0],
    ].map((p) => Float32Array.from(p));
    const { points, explained } = pca2(vs);
    expect(points).toHaveLength(4);
    expect(Math.abs(points[0]?.[0] ?? 0)).toBeGreaterThan(9);
    expect(explained).toBeGreaterThan(0.99);
    expect(pca2([])).toEqual({ points: [], explained: 0 });
  });
});

describe('embedding text', () => {
  it('reads options in every stored layout and strips HTML', () => {
    expect(optionList('["a","b"]')).toEqual(['a', 'b']);
    expect(optionList('[{"text":"x"},{"html":"<b>y</b>"}]')).toEqual(['x', '<b>y</b>']);
    expect(optionList(null, ['p', null, 'q', ''])).toEqual(['p', 'q']);
    expect(embedText('<p>What  is <i>g</i>?</p>', ['9.8', '<b>10</b>'])).toBe(
      'What is g ?\nOptions: 9.8 | 10',
    );
    expect(textHash('a')).not.toBe(textHash('b'));
    expect(textHash('a')).toHaveLength(14);
  });
});
