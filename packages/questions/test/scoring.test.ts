import { describe, expect, it } from 'vitest';
import {
  answerText,
  hasAnswer,
  isAnswered,
  markAnswer,
  numberKeyText,
  scoringOf,
  storedKey,
  typedNumber,
} from '../src/scoring';

const scoring = (type: string, answer: unknown, marks: unknown) => {
  const s = scoringOf(type, JSON.stringify(answer), JSON.stringify({ scoring: marks }));
  if (!s) throw new Error('no scoring');
  return s;
};
const picks = (...p: number[]) => ({ picks: p });

describe('past-paper marking', () => {
  it('leaves questions without their own marks alone', () => {
    expect(scoringOf('mcq_single', '{"index":1}', '{}')).toBeNull();
    expect(scoringOf('mcq_single', '{"index":1}', 'broken')).toBeNull();
  });

  it('marks one correct option, and a key that accepts more than one', () => {
    const s = scoring('mcq_single', { index: 1 }, { full: 3, wrong: -1 });
    expect(markAnswer(s, picks(1))).toEqual({ state: 'correct', marks: 3, max: 3 });
    expect(markAnswer(s, picks(0))).toMatchObject({ state: 'wrong', marks: -1 });
    expect(markAnswer(s, undefined)).toMatchObject({ state: 'skipped', marks: 0, max: 3 });
    const either = scoring('mcq_single', { accepted: [[0], [1]] }, { full: 4, wrong: -1 });
    expect(markAnswer(either, picks(1)).marks).toBe(4);
    expect(markAnswer(either, picks(2)).marks).toBe(-1);
  });

  it('gives a mark for each right option only when no wrong one is chosen', () => {
    const s = scoring(
      'mcq_multi',
      { indices: [0, 1, 3] },
      { full: 4, wrong: -2, per_option: true },
    );
    expect(markAnswer(s, picks(3, 0, 1)).marks).toBe(4);
    expect(markAnswer(s, picks(0, 3))).toEqual({ state: 'partial', marks: 2, max: 4 });
    expect(markAnswer(s, picks(1)).marks).toBe(1);
    expect(markAnswer(s, picks(0, 1, 2))).toMatchObject({ state: 'wrong', marks: -2 });
    expect(markAnswer(s, picks(0, 1, 2, 3)).marks).toBe(-2);
    const four = scoring(
      'mcq_multi',
      { indices: [0, 1, 2, 3] },
      { full: 4, wrong: -2, per_option: true },
    );
    expect(markAnswer(four, picks(0, 1, 2)).marks).toBe(3);
    const whole = scoring('mcq_multi', { indices: [0, 1] }, { full: 4, wrong: -2 });
    expect(markAnswer(whole, picks(0)).marks).toBe(-2);
  });

  it('never marks a drawing task', () => {
    const s = scoring('numeric', {}, { full: 50, wrong: 0, given: 'drawing' });
    expect(s.given).toBe('drawing');
    expect(markAnswer(s, { value: '5' })).toEqual({ state: 'given', marks: 0, max: 0 });
  });

  it('accepts every option set the key allows', () => {
    const s = scoring(
      'mcq_multi',
      { accepted: [[0, 2], [0]] },
      { full: 4, wrong: -2, per_option: true },
    );
    expect(markAnswer(s, picks(0)).marks).toBe(4);
    expect(markAnswer(s, picks(0, 2)).marks).toBe(4);
    expect(markAnswer(s, picks(2)).marks).toBe(1);
  });

  it('reads typed numbers and ranges', () => {
    const s = scoring(
      'numeric',
      {
        ranges: [
          [-29.95, -29.8],
          [29.8, 29.95],
        ],
      },
      { full: 4, wrong: 0 },
    );
    expect(markAnswer(s, { value: '-29.9' }).marks).toBe(4);
    expect(markAnswer(s, { value: '−29.9' }).marks).toBe(4);
    expect(markAnswer(s, { value: '29.95' }).marks).toBe(4);
    expect(markAnswer(s, { value: '30' })).toMatchObject({ state: 'wrong', marks: 0 });
    expect(markAnswer(s, { value: '-' }).state).toBe('skipped');
    expect(typedNumber('.5')).toBe(0.5);
    expect(typedNumber('1.2.3')).toBeNull();
    expect(typedNumber('1e3')).toBeNull();
    expect(numberKeyText([[5, 5]])).toBe('5');
    expect(
      numberKeyText([
        [75, 79],
        [94, 95],
      ]),
    ).toBe('75 to 79 or 94 to 95');
  });

  it('marks a grid whole or row by row', () => {
    const key = { rows: [[[0, 1]], [[2]], [[1, 3], [1]], [[0]]] };
    const marks = { full: 8, wrong: -1, columns: ['P', 'Q', 'R', 'S'] };
    const whole = scoring('match', key, marks);
    const rows = scoring('match', key, { ...marks, row: { right: 2, wrong: -1 } });
    const right = { rows: [[1, 0], [2], [1], [0]] };
    expect(markAnswer(whole, right).marks).toBe(8);
    const part = { rows: [[0, 1], [2], [], [3]] };
    expect(markAnswer(whole, part)).toMatchObject({ state: 'wrong', marks: -1 });
    expect(markAnswer(rows, part)).toEqual({ state: 'partial', marks: 3, max: 8 });
    expect(markAnswer(rows, { rows: [[], [], [], []] }).state).toBe('skipped');
    expect(markAnswer(rows, { rows: [[0], [], [], []] })).toMatchObject({
      state: 'wrong',
      marks: -1,
    });
  });

  it('gives everyone the marks, or nobody, when the exam office did', () => {
    const all = scoring('numeric', {}, { full: 3, wrong: 0, given: 'all' });
    expect(markAnswer(all, undefined)).toEqual({ state: 'given', marks: 3, max: 3 });
    const off = scoring('mcq_multi', {}, { full: 4, wrong: 0, given: 'cancelled' });
    expect(markAnswer(off, picks(1))).toEqual({ state: 'given', marks: 0, max: 0 });
  });

  it('never marks a question whose key is missing', () => {
    const s = scoring('mcq_multi', null, { full: 4, wrong: -2 });
    expect(markAnswer(s, picks(1)).state).toBe('skipped');
    expect(isAnswered({ rows: [[], []] })).toBe(false);
  });
});

describe('answers as the school app shows them', () => {
  it('reads the stored key with or without its own marks', () => {
    expect(storedKey('number', '{"ranges":[[1,2]]}')).toEqual({ ranges: [[1, 2]] });
    expect(storedKey('multi', '{"accepted":[[0,2]]}')).toEqual({ keys: [[0, 2]] });
    expect(storedKey('multi', 'broken')).toEqual({});
  });

  it('writes one option, several, or a number', () => {
    expect(answerText({ correctIndex: 1 })).toBe('B');
    expect(answerText({ correctIndex: null, acceptedOptions: [[2, 0]] })).toBe('A, C');
    expect(answerText({ correctIndex: null, acceptedOptions: [[0], [0, 1]] })).toBe('A or A, B');
    expect(answerText({ correctIndex: null, acceptedNumbers: [[12, 12]] })).toBe('12');
    expect(hasAnswer({ correctIndex: null })).toBe(false);
  });
});
