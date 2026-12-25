import { describe, expect, it } from 'vitest';
import {
  answerCell,
  answerKey,
  answersString,
  DEFAULT_MARKING,
  grade,
  printOrder,
  questionStats,
  rollKey,
  unmarkedNumbers,
} from './paper-grading';

const q = (id: string, correctIndex: number | null, subjectName = 'Physics') => ({
  id,
  options: ['w', 'x', 'y', 'z'],
  correctIndex,
  optionImageUrls: {} as Record<string, string>,
  subjectName,
  chapterName: null,
});

// Test order: q1 (A), q2 (B), q3 (C, Chemistry), q4 (D).
const questions = [q('q1', 0), q('q2', 1), q('q3', 2, 'Chemistry'), q('q4', 3)];
// Set B: q4, q3, q2, q1; q4's options reversed (its answer D moves to A).
const setB = {
  questionOrder: ['q4', 'q3', 'q2', 'q1'],
  optionOrders: { q4: [3, 2, 1, 0] },
};

describe('paper grading', () => {
  it('builds each set key in printed order, with sections gathered', () => {
    expect(answerKey(questions, undefined, 'none').map((k) => k.correctIndex)).toEqual([
      0, 1, 2, 3,
    ]);
    const b = answerKey(questions, setB, 'none');
    expect(b.map((k) => k.questionId)).toEqual(['q4', 'q3', 'q2', 'q1']);
    expect(b.map((k) => k.correctIndex)).toEqual([0, 2, 1, 0]);
    expect(b[0]?.original).toEqual([3, 2, 1, 0]);
    // By subject: Physics first (it appears first), then Chemistry.
    expect(printOrder(questions, undefined, 'subject').map((x) => x.id)).toEqual([
      'q1',
      'q2',
      'q4',
      'q3',
    ]);
  });

  it('grades with the right set key: +4, -1, blanks and double marks', () => {
    const keyA = answerKey(questions, undefined, 'none');
    const keyB = answerKey(questions, setB, 'none');
    // Same marks on set A: all right.
    expect(grade(keyA, 'ABCD', DEFAULT_MARKING)).toMatchObject({
      score: 16,
      maxScore: 16,
      correct: 4,
    });
    // The same string on set B (key A C B A): only the first is right.
    const b = grade(keyB, 'ABCD', DEFAULT_MARKING);
    expect(b).toMatchObject({ score: 4 - 3, correct: 1, wrong: 3 });
    // Blank, double mark, short string.
    const mixed = grade(keyA, 'A*', DEFAULT_MARKING);
    expect(mixed).toMatchObject({ score: 4 - 1, correct: 1, multi: 1, blank: 2, wrong: 0 });
    expect(mixed.subjects).toEqual({
      Physics: { correct: 1, wrong: 1, unattempted: 1 },
      Chemistry: { correct: 0, wrong: 0, unattempted: 1 },
    });
    // Other marking, and a question without an answer earns nothing.
    const noKey = answerKey([q('a', 0), q('b', null)], undefined, 'none');
    expect(grade(noKey, 'BA', { correct: 3, wrong: -0.25, blank: 0 })).toMatchObject({
      score: -0.25,
      maxScore: 3,
      wrong: 1,
      correct: 0,
    });
  });

  it('reads answer cells and strings', () => {
    expect(answerCell('a')).toBe('A');
    expect(answerCell(' 3 ')).toBe('C');
    expect(answerCell('')).toBe('-');
    expect(answerCell('A,B')).toBe('*');
    expect(answerCell('BB')).toBe('B');
    expect(answerCell('E')).toBeNull();
    expect(answersString('AB-*d')).toBe('AB-*D');
    expect(answersString('A, ,C,4')).toBe('A-CD');
    expect(answersString('ABC--')).toBe('ABC');
    expect(answersString('AQ')).toBeNull();
  });

  it('maps question stats from shuffled sets back to the test', () => {
    const keyA = answerKey(questions, undefined, 'none');
    const keyB = answerKey(questions, setB, 'none');
    const stats = questionStats(keyA, [
      { key: keyA, answers: 'ABCD' },
      { key: keyB, answers: 'A-B*' },
    ]);
    const q4 = stats.find((s) => s.questionId === 'q4');
    // Set B's A on q4 is the test's D: right.
    expect(q4).toMatchObject({ number: 4, correct: 2, picks: [0, 0, 0, 2] });
    expect(stats.find((s) => s.questionId === 'q1')).toMatchObject({ correct: 1, multi: 1 });
    expect(stats.find((s) => s.questionId === 'q3')).toMatchObject({ correct: 1, blank: 1 });
  });

  it('compares roll numbers loosely', () => {
    expect(rollKey(' 00123 ')).toBe('123');
    expect(rollKey('a 12')).toBe('A12');
    expect(rollKey('0')).toBe('0');
  });

  it('leaves out questions a sheet cannot mark, and names them', () => {
    const mixed = [
      q('q1', 0),
      { ...q('n', null), kind: 'numeric' as const, options: [] },
      { ...q('m', null), kind: 'multi' as const, acceptedOptions: [[0, 2]] },
      q('q4', 3),
    ];
    const key = answerKey(mixed, undefined, 'none');
    expect(unmarkedNumbers(key)).toEqual([2, 3]);
    expect(grade(key, 'ABBD', DEFAULT_MARKING)).toMatchObject({
      score: 8,
      maxScore: 8,
      correct: 2,
      wrong: 0,
    });
  });
});
