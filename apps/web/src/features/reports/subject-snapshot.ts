import type { StudentReportResponse } from '@kiwiteach/shared';

/**
 * Per-subject report card rows, as the old ReportSubjectSections showed them:
 * tests, accuracy, trend, a one-line impression and points to discuss. Pure,
 * from the attempts that count (each exam's best attempt), oldest first.
 */

type Attempt = StudentReportResponse['attempts'][number];

export type Trend = 'up' | 'steady' | 'down' | 'single';
export type Impression = 'strong' | 'onTrack' | 'practice' | 'attention';
export type Point = 'blanks' | 'guessing' | 'accurate' | 'weakest' | 'strongest';

export interface SubjectSnapshot {
  subject: string;
  tests: number;
  questions: number;
  correct: number;
  wrong: number;
  blank: number;
  /** Right out of all questions, 0–100. */
  correctPct: number;
  /** Right out of the questions attempted, 0–100. */
  accuracyPct: number;
  trend: Trend;
  impression: Impression;
  points: Point[];
}

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

function trendOf(series: number[]): Trend {
  if (series.length < 2) return 'single';
  const half = Math.floor(series.length / 2);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const diff = avg(series.slice(-half)) - avg(series.slice(0, half));
  return diff >= 5 ? 'up' : diff <= -5 ? 'down' : 'steady';
}

function impressionOf(correctPct: number): Impression {
  if (correctPct >= 75) return 'strong';
  if (correctPct >= 50) return 'onTrack';
  if (correctPct >= 30) return 'practice';
  return 'attention';
}

export function subjectSnapshots(attempts: Attempt[]): SubjectSnapshot[] {
  const by = new Map<string, { series: number[]; c: number; w: number; b: number; p: number }>();
  for (const a of attempts) {
    if (!a.counted) continue;
    for (const [name, s] of Object.entries(a.subjects)) {
      const row = by.get(name) ?? { series: [], c: 0, w: 0, b: 0, p: 0 };
      row.c += s.correct;
      row.w += s.wrong;
      row.b += s.unattempted;
      row.p += s.partial ?? 0;
      row.series.push(pct(s.correct, s.correct + s.wrong + s.unattempted + (s.partial ?? 0)));
      by.set(name, row);
    }
  }
  const rows: SubjectSnapshot[] = [...by].map(([subject, r]) => {
    const questions = r.c + r.w + r.b + r.p;
    const correctPct = pct(r.c, questions);
    const points: Point[] = [];
    if (r.b > questions * 0.25) points.push('blanks');
    if (r.w > r.c) points.push('guessing');
    else if (pct(r.c, r.c + r.w) >= 80) points.push('accurate');
    return {
      subject,
      tests: r.series.length,
      questions,
      correct: r.c,
      wrong: r.w,
      blank: r.b,
      correctPct,
      accuracyPct: pct(r.c, r.c + r.w),
      trend: trendOf(r.series),
      impression: impressionOf(correctPct),
      points,
    };
  });
  if (rows.length > 1) {
    const sorted = [...rows].sort((a, b) => a.correctPct - b.correctPct);
    sorted[0]?.points.push('weakest');
    sorted.at(-1)?.points.push('strongest');
  }
  return rows.sort((a, b) => a.subject.localeCompare(b.subject));
}
