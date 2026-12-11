import type { ClassReportResponse } from '@kiwiteach/shared';

const cell = (value: string | number) => {
  if (typeof value === 'number') return String(value);
  const s = value;
  // Quote, and stop a spreadsheet reading a leading = + - @ as a formula.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** Percent of max score, rounded; null when not taken. */
export function percent(score: number | undefined, max: number): number | null {
  if (score === undefined || max <= 0) return null;
  return Math.round((score / max) * 100);
}

/** A student's average percent across the tests they took. */
export function averagePercent(
  scores: Record<string, number>,
  exams: { id: string; maxScore: number }[],
): number | null {
  const taken = exams
    .map((e) => percent(scores[e.id], e.maxScore))
    .filter((p): p is number => p !== null);
  return taken.length ? Math.round(taken.reduce((a, b) => a + b, 0) / taken.length) : null;
}

/** The class report as CSV: one row a student, one column a test, then the average. */
export function classReportCsv(report: ClassReportResponse): string {
  const head = [
    'Roll no.',
    'Name',
    ...report.exams.map((e) => `${e.name} (/${e.maxScore})`),
    'Average %',
  ];
  const rows = report.students.map((s) => [
    s.rollNumber ?? '',
    s.name,
    ...report.exams.map((e) => s.scores[e.id] ?? ''),
    averagePercent(s.scores, report.exams) ?? '',
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
