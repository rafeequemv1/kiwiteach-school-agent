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
import { qualityPrompt, readIssues } from '../src/lib/quality';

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

describe('quality check replies', () => {
  it('keeps well-formed issues for known questions and drops the rest', () => {
    const reply = `Here you go:
[{"n": 1, "issues": [{"category": "Answer", "severity": "high", "note": "Answer should be B."}]},
 {"n": 2, "issues": []},
 {"n": 9, "issues": [{"category": "answer", "note": "out of range"}]},
 {"n": 3, "issues": [{"category": "weird", "severity": "extreme", "note": "Typo in option C."}, {"note": ""}]}]`;
    expect(readIssues(reply, 3)).toEqual([
      { n: 1, category: 'answer', severity: 'high', note: 'Answer should be B.' },
      { n: 3, category: 'other', severity: 'medium', note: 'Typo in option C.' },
    ]);
    expect(readIssues('no json here', 3)).toEqual([]);
    expect(readIssues('[not json', 3)).toEqual([]);
  });

  it('numbers the questions and gives the chapter and its topics', () => {
    const { user } = qualityPrompt({ name: 'Optics', subjectName: 'Physics', topics: ['Lenses'] }, [
      {
        id: 'q',
        question_text: 'Power of lens?',
        options: '["1 D","2 D"]',
        correct_index: 1,
        explanation: null,
        question_type: 'mcq',
      },
    ]);
    expect(user).toContain('Chapter: Optics');
    expect(user).toContain('Chapter topics: Lenses');
    expect(user).toContain('Question 1:\nPower of lens?\n(A) 1 D\n(B) 2 D\nMarked answer: (B)');
  });
});
