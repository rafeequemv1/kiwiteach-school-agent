import { describe, expect, it } from 'vitest';
import { averagePercent, classReportCsv } from './csv';

const exams = [
  { id: 'a', name: 'Unit 1', opensAt: 0, maxScore: 40 },
  { id: 'b', name: 'Unit "2"', opensAt: 0, maxScore: 20 },
];

describe('class report CSV', () => {
  it('averages only the tests taken', () => {
    expect(averagePercent({ a: 20 }, exams)).toBe(50);
    expect(averagePercent({ a: 40, b: 10 }, exams)).toBe(75);
    expect(averagePercent({}, exams)).toBeNull();
  });

  it('quotes cells and defuses formulas', () => {
    const csv = classReportCsv({
      class: { id: 'c', name: '12 A', joinCode: 'X', studentCount: 1, joinedCount: 1 },
      exams,
      students: [
        { id: 's', name: '=HYPERLINK()', rollNumber: '1', joined: true, scores: { a: -4 } },
      ],
    });
    expect(csv.split('\r\n')).toEqual([
      'Roll no.,Name,Unit 1 (/40),"Unit ""2"" (/20)",Average %',
      "1,'=HYPERLINK(),-4,,-10",
    ]);
  });
});
