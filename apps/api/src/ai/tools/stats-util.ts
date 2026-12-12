import type { TenantDb } from '@kiwiteach/db';
import type { ChartType } from '@kiwiteach/shared';
import { percent } from './types';

/**
 * Shared pieces of the analytics tools (stats.ts, stats-more.ts): each tool
 * returns a dataset (labels and up to three series of numbers) that make_chart
 * can plot, read only through the tenant guard and pinned to the school.
 */

export interface Dataset {
  title: string;
  labels: string[];
  series: { label: string; data: (number | null)[] }[];
  unit: string | null;
  /** The chart that suits it best; make_chart may be asked for another. */
  defaultType: ChartType;
}

export const MAX_ROWS = 30;
export const BANDS = ['0–39%', '40–59%', '60–79%', '80–100%'] as const;

export const short = (text: string, max = 40) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** Index into BANDS for a percentage. */
export const bandOf = (p: number) => (p >= 80 ? 3 : p >= 60 ? 2 : p >= 40 ? 1 : 0);

/** The rows of a dataset for the model: label and values, no more than it needs. */
export function rowsOf(d: Dataset) {
  return d.labels.map((label, i) => ({
    label,
    ...Object.fromEntries(d.series.map((s) => [s.label, s.data[i] ?? null])),
  }));
}

/** A student's percentage over the exams they took, or null. */
export function overall(scores: Record<string, number>, maxOf: Map<string, number>): number | null {
  let got = 0;
  let max = 0;
  for (const [id, score] of Object.entries(scores)) {
    const m = maxOf.get(id);
    if (!m) continue;
    got += score;
    max += m;
  }
  return percent(got, max);
}

/** Each student's best submitted score at each of these exams of the school. */
export async function bestScores(db: TenantDb, schoolId: string, examIds: string[]) {
  if (examIds.length === 0) return new Map<string, Map<string, number>>();
  const rows = await db.query
    .selectFrom('online_exams as e')
    .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
    .select(['a.exam_id', 'a.user_id', 'a.score'])
    .where('e.school_id', '=', schoolId)
    .where('a.school_id', '=', schoolId)
    .where('e.id', 'in', examIds)
    .where('a.status', '=', 'submitted')
    .limit(20_000)
    .execute();
  const best = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const byUser = best.get(r.exam_id) ?? new Map<string, number>();
    byUser.set(
      r.user_id,
      Math.max(byUser.get(r.user_id) ?? Number.NEGATIVE_INFINITY, r.score ?? 0),
    );
    best.set(r.exam_id, byUser);
  }
  return best;
}

/** The school's (or a class's) most recent exams that have opened, oldest first. */
export async function recentExams(db: TenantDb, schoolId: string, limit: number, classId?: string) {
  const now = Math.floor(Date.now() / 1000);
  let q = db.query
    .selectFrom('online_exams as e')
    .select(['e.id', 'e.name', 'e.opens_at', 'e.question_count', 'e.marks_correct'])
    .where('e.school_id', '=', schoolId)
    .where('e.opens_at', '<=', now);
  if (classId) {
    q = q.where((eb) =>
      eb.exists(
        eb
          .selectFrom('exam_classes as k')
          .select('k.exam_id')
          .whereRef('k.exam_id', '=', 'e.id')
          .where('k.school_id', '=', schoolId)
          .where('k.class_id', '=', classId),
      ),
    );
  }
  const rows = await q.orderBy('e.opens_at', 'desc').limit(limit).execute();
  return rows.reverse().map((e) => ({ ...e, maxScore: e.question_count * e.marks_correct }));
}
