import { describe, expect, it } from 'vitest';
import type { SheetRead } from './omr-read';
import { inParts, needsLook, toResultRows, toReviewSheets } from './scan-model';

const read = (over: Partial<SheetRead>): SheetRead => ({
  page: 0,
  roll: '12',
  rollFlagged: false,
  setCode: 'A',
  setFlagged: false,
  answers: 'AB',
  flagged: [],
  levels: [],
  ...over,
});
const page = (r: SheetRead) => ({ name: 'scan.jpg', preview: '', read: r });

describe('scan review', () => {
  it('keeps one sheet per scan for a short test', () => {
    const sheets = toReviewSheets([page(read({})), page(read({ flagged: [1] }))], 5);
    expect(sheets).toHaveLength(2);
    expect(sheets[0]?.answers).toBe('AB---');
    expect(needsLook(sheets[0] as never)).toBe(false);
    expect(needsLook(sheets[1] as never)).toBe(true);
    expect(toResultRows(sheets)).toEqual([
      { rollNumber: '12', setCode: 'A', answers: 'AB' },
      { rollNumber: '12', setCode: 'A', answers: 'AB' },
    ]);
  });

  it('puts the sheets of a long test together by roll number and set', () => {
    const sheets = toReviewSheets(
      [page(read({ answers: 'C' })), page(read({ page: 1, answers: 'D', flagged: [204] }))],
      210,
    );
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.answers[0]).toBe('C');
    expect(sheets[0]?.answers[204]).toBe('D');
    expect(sheets[0]?.answers).toHaveLength(210);
    expect(sheets[0]?.flagged).toEqual([204]);
  });

  it('splits uploads into parts', () => {
    const rows = Array.from({ length: 500 }, () => ({ answers: 'A'.repeat(300) }));
    const parts = inParts(rows);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.flat()).toHaveLength(500);
  });
});
