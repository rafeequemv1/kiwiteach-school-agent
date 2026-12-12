import { describe, expect, it } from 'vitest';
import { rollDigits } from './omr-geometry';
import { readSheet, type SheetRead } from './omr-read';
import { drawSheet, placed } from './omr-synthetic';

const W = 1300;
const H = 1800;
const answers = 'ABCD-DCBA*AB--CADBBCAD-ABCDABC';

function read(...args: Parameters<typeof drawSheet>): SheetRead {
  const out = readSheet(drawSheet(...args), args[3].questionCount);
  if (typeof out === 'string') throw new Error(out);
  return out;
}

describe('reading OMR sheets', () => {
  it('reads a straight scan: roll number, set and every answer', () => {
    const got = read(W, H, placed(W, H, 6.5, 0), {
      questionCount: 30,
      answers,
      roll: '1024',
      setCode: 'C',
    });
    expect(got.roll).toBe('1024');
    expect(got.rollFlagged).toBe(false);
    expect(got.setCode).toBe('C');
    expect(got.answers).toBe(answers);
    // Only the double mark (question 10) is worth a look.
    expect(got.flagged).toEqual([9]);
  });

  it('reads a tilted, smaller photo in perspective', () => {
    const corners = placed(W, H, 5.2, 4).map((p, i) => ({
      x: p.x + (i >= 2 ? 25 : 0),
      y: p.y + (i % 2 === 1 ? 18 : 0),
    }));
    const got = read(W, H, corners, { questionCount: 30, answers, roll: '00731', setCode: 'B' });
    expect(got).toMatchObject({ roll: '00731', setCode: 'B', answers });
  });

  it('turns round a sheet scanned upside down', () => {
    const got = read(W, H, placed(W, H, 6, 180), {
      questionCount: 30,
      answers,
      roll: '58',
      setCode: 'A',
    });
    expect(got).toMatchObject({ roll: '58', setCode: 'A', answers });
  });

  it('flags faint marks and reads no set when none is filled', () => {
    const got = read(W, H, placed(W, H, 6.5, -2), {
      questionCount: 12,
      answers: 'A-C',
      roll: '7',
      setCode: null,
      smudges: [2, 5],
    });
    expect(got.answers).toBe('A-C---------');
    expect(got.flagged).toEqual([1, 4]);
    expect(got.setCode).toBeNull();
  });

  it('knows which sheet of a long test it is', () => {
    const got = read(W, H, placed(W, H, 6.5, 1), {
      questionCount: 250,
      answers: 'DCBA',
      roll: '3',
      setCode: 'D',
      page: 1,
    });
    expect(got.page).toBe(1);
    expect(got.answers.slice(0, 5)).toBe('DCBA-');
    expect(got.answers).toHaveLength(250 - 204);
  });

  it('says so when there are no corner marks', () => {
    const blank = { width: 400, height: 500, data: new Uint8Array(400 * 500).fill(230) };
    expect(readSheet(blank, 10)).toBe('marks_not_found');
  });

  it('fills roll bubbles only for all-digit roll numbers that fit', () => {
    expect(rollDigits('0042')).toEqual([0, 0, 4, 2]);
    expect(rollDigits('A-12')).toBeNull();
    expect(rollDigits('123456789')).toBeNull();
  });
});
