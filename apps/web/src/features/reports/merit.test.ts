import { describe, expect, it } from 'vitest';
import { type CampusInput, campusStats, globalStats, merit, meritRows, rankRows } from './merit';

const student = (id: string, name: string, classId: string | null) => ({
  id,
  name,
  rollNumber: null,
  email: null,
  phone: null,
  classId,
  joined: true,
});
const klass = { id: 'c1', name: '12A', joinCode: 'X', studentCount: 2, joinedCount: 2 };

const campus: CampusInput = {
  id: 's1',
  name: 'North',
  classes: [klass],
  roster: [student('a', 'Ana', 'c1'), student('b', 'Ben', 'c1'), student('c', 'Cy', null)],
  reports: [
    {
      class: klass,
      exams: [
        { id: 'e1', name: 'T1', opensAt: 0, maxScore: 10 },
        { id: 'e2', name: 'T2', opensAt: 0, maxScore: 20 },
      ],
      students: [
        { id: 'a', name: 'Ana', rollNumber: null, joined: true, scores: { e1: 9, e2: 18 } },
        { id: 'b', name: 'Ben', rollNumber: null, joined: true, scores: { e1: 5 } },
      ],
    },
  ],
};

describe('reports merit list', () => {
  const rows = meritRows([campus]);

  it('averages each student over the tests they took', () => {
    expect(rows.map((r) => [r.name, r.testCount, r.avgAccuracy, r.className])).toEqual([
      ['Ana', 2, 90, '12A'],
      ['Ben', 1, 50, '12A'],
      ['Cy', 0, 0, null],
    ]);
  });

  it('counts attempts and averages only students with tests', () => {
    expect(globalStats(rows)).toEqual({ students: 3, tests: 3, avgAccuracy: 70 });
    expect(campusStats([campus], rows)[0]).toMatchObject({ studentCount: 3, avgAccuracy: 47 });
  });

  it('filters by name and campus and ranks best first', () => {
    expect(rankRows(rows, 'b', 'all').map((r) => r.name)).toEqual(['Ben']);
    expect(rankRows(rows, '', 'other')).toEqual([]);
    expect(rankRows(rows, '', 's1')[0]?.name).toBe('Ana');
  });

  it('gives the old merit bands', () => {
    expect([merit(80), merit(60), merit(59)]).toEqual([
      'distinction',
      'proficient',
      'foundational',
    ]);
  });
});
