import { describe, expect, it } from 'vitest';
import { DEFAULT_PAPER_LAYOUT, PaperLayout } from './paper-print';
import {
  applyVariant,
  canShuffleOptions,
  isPermutation,
  makeVariant,
  permuteOptions,
  shuffledIndexes,
  type VariantInput,
} from './paper-variants';

const question = (id: string, correctIndex: number | null = 0) => ({
  id,
  options: ['red', 'green', 'blue', 'yellow'],
  correctIndex,
  optionImageUrls: {} as Record<string, string>,
});

const inputs = (n: number, group = (i: number) => (i < n / 2 ? 'Physics' : 'Chemistry')) =>
  Array.from(
    { length: n },
    (_, i): VariantInput => ({
      id: `q${i}`,
      group: group(i),
      options: ['red', 'green', 'blue', 'yellow'],
      kind: 'mcq',
    }),
  );

describe('paper variants', () => {
  it('shuffles the same way for the same seed, and differently for another', () => {
    expect(shuffledIndexes(20, 'x')).toEqual(shuffledIndexes(20, 'x'));
    expect(shuffledIndexes(20, 'x')).not.toEqual(shuffledIndexes(20, 'y'));
    expect(isPermutation(shuffledIndexes(20, 'x'), 20)).toBe(true);
  });

  it('keeps every question once and each subject together', () => {
    const qs = inputs(10);
    const v = makeVariant(qs, 'seed', false);
    expect([...v.questionOrder].sort()).toEqual(qs.map((q) => q.id).sort());
    expect(v.questionOrder.slice(0, 5).every((id) => Number(id.slice(1)) < 5)).toBe(true);
    expect(v.questionOrder).not.toEqual(qs.map((q) => q.id));
    expect(v.optionOrders).toEqual({});
  });

  it('moves the correct answer with its option', () => {
    const qs = inputs(6);
    const v = makeVariant(qs, 'opts', true);
    expect(Object.keys(v.optionOrders).length).toBeGreaterThan(0);
    const paper = applyVariant(
      qs.map((q, i) => question(q.id, i % 4)),
      v,
    );
    for (const q of paper) {
      const original = question(q.id, Number(q.id.slice(1)) % 4);
      // The option printed as correct is the same text as the original correct one.
      expect(q.options[q.correctIndex as number]).toBe(
        original.options[original.correctIndex as number],
      );
      expect([...q.options].sort()).toEqual([...original.options].sort());
    }
  });

  it('moves option pictures with their options', () => {
    const q = {
      ...question('p', 2),
      optionImageUrls: { '0': '/a.png', '2': '/c.png', '2:1': '/c2.png' },
    };
    const moved = permuteOptions(q, [2, 0, 3, 1]);
    expect(moved.options).toEqual(['blue', 'red', 'yellow', 'green']);
    expect(moved.correctIndex).toBe(0);
    expect(moved.optionImageUrls).toEqual({ '1': '/a.png', '0': '/c.png', '0:1': '/c2.png' });
  });

  it('ignores an option order that no longer fits the question', () => {
    const q = question('p', 1);
    expect(permuteOptions(q, [1, 0])).toBe(q);
    expect(permuteOptions(q, [0, 0, 1, 2])).toBe(q);
    expect(permuteOptions({ ...q, correctIndex: null }, [3, 2, 1, 0]).correctIndex).toBeNull();
  });

  it('keeps options that refer to other options in place', () => {
    expect(canShuffleOptions({ kind: 'mcq', options: ['1', '2', '3', 'All of the above'] })).toBe(
      false,
    );
    expect(canShuffleOptions({ kind: 'mcq', options: ['x', 'y', 'Both (a) and (b)', 'z'] })).toBe(
      false,
    );
    expect(canShuffleOptions({ kind: 'assertion', options: ['p', 'q', 'r', 's'] })).toBe(false);
    expect(canShuffleOptions({ kind: 'mcq', options: ['$2\\,m$', '$3\\,m$', '4', '5'] })).toBe(
      true,
    );
  });

  it('follows changes to the test after the set was made', () => {
    const paper = applyVariant([question('a'), question('b'), question('new')], {
      questionOrder: ['b', 'gone', 'a', 'b'],
      optionOrders: {},
    });
    expect(paper.map((q) => q.id)).toEqual(['b', 'a', 'new']);
    expect(applyVariant([question('a')], undefined).map((q) => q.id)).toEqual(['a']);
  });

  it('reads an old saved layout with defaults for newer fields', () => {
    expect(PaperLayout.parse({ columns: 1 })).toEqual({ ...DEFAULT_PAPER_LAYOUT, columns: 1 });
    // Two columns unless a layout says otherwise (the old app's columnCount 2).
    expect(PaperLayout.parse({}).columns).toBe(2);
    expect(PaperLayout.safeParse({ fontSize: 40 }).success).toBe(false);
  });

  it('moves every right option of a several-right question, and leaves a number alone', () => {
    const multi = { ...question('m', null), acceptedOptions: [[0, 2]] };
    const moved = permuteOptions(multi, [3, 2, 1, 0]);
    expect(moved.options).toEqual(['yellow', 'blue', 'green', 'red']);
    expect(moved.acceptedOptions).toEqual([[1, 3]]);
    expect(moved.correctIndex).toBeNull();
    const number = { id: 'n', options: [], kind: 'numeric' as const, group: 'Physics' };
    expect(canShuffleOptions(number)).toBe(false);
    expect(makeVariant([number], 'seed', true).optionOrders).toEqual({});
  });
});
