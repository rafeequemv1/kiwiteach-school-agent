import type { ClassReportResponse, RosterStudent, SchoolClass } from '@kiwiteach/shared';
import { percent } from './csv';

/** One school's data for the reports dashboard. */
export interface CampusInput {
  id: string;
  name: string;
  classes: SchoolClass[];
  roster: RosterStudent[];
  reports: ClassReportResponse[];
}

export interface MeritRow {
  id: string;
  name: string;
  email: string | null;
  rollNumber: string | null;
  schoolId: string;
  schoolName: string;
  classId: string | null;
  className: string | null;
  testCount: number;
  /** Average percent of max score over the tests taken; 0 with none. */
  avgAccuracy: number;
}

export interface CampusStat {
  id: string;
  name: string;
  studentCount: number;
  avgAccuracy: number;
}

const mean = (values: number[]) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;

/** The old merit list: every roster student with their online test count and average. */
export function meritRows(campuses: CampusInput[]): MeritRow[] {
  return campuses.flatMap((campus) => {
    const classNames = new Map(campus.classes.map((c) => [c.id, c.name]));
    const percents = new Map<string, number[]>();
    for (const report of campus.reports) {
      for (const s of report.students) {
        const list = percents.get(s.id) ?? [];
        for (const exam of report.exams) {
          const p = percent(s.scores[exam.id], exam.maxScore);
          if (p !== null) list.push(p);
        }
        percents.set(s.id, list);
      }
    }
    return campus.roster.map((s) => {
      const taken = percents.get(s.id) ?? [];
      return {
        id: s.id,
        name: s.name,
        email: s.email,
        rollNumber: s.rollNumber,
        schoolId: campus.id,
        schoolName: campus.name,
        classId: s.classId,
        className: s.classId ? (classNames.get(s.classId) ?? null) : null,
        testCount: taken.length,
        avgAccuracy: mean(taken),
      };
    });
  });
}

/** Per-school student count and average, as the old campus comparison worked them out. */
export function campusStats(campuses: CampusInput[], rows: MeritRow[]): CampusStat[] {
  return campuses.map((c) => {
    const own = rows.filter((r) => r.schoolId === c.id);
    return {
      id: c.id,
      name: c.name,
      studentCount: own.length,
      avgAccuracy: mean(own.map((r) => r.avgAccuracy)),
    };
  });
}

/** The header's three numbers: students, test attempts, average of those who took a test. */
export function globalStats(rows: MeritRow[]) {
  const withTests = rows.filter((r) => r.testCount > 0);
  return {
    students: rows.length,
    tests: rows.reduce((n, r) => n + r.testCount, 0),
    avgAccuracy: mean(withTests.map((r) => r.avgAccuracy)),
  };
}

/** Search and campus filter, best first. */
export function rankRows(rows: MeritRow[], query: string, schoolId: string): MeritRow[] {
  const q = query.trim().toLowerCase();
  return rows
    .filter(
      (r) => (schoolId === 'all' || r.schoolId === schoolId) && r.name.toLowerCase().includes(q),
    )
    .sort((a, b) => b.avgAccuracy - a.avgAccuracy || b.testCount - a.testCount);
}

export type Merit = 'distinction' | 'proficient' | 'foundational';
export const merit = (avg: number): Merit =>
  avg >= 80 ? 'distinction' : avg >= 60 ? 'proficient' : 'foundational';
