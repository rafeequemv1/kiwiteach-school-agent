import type { ReviewFlag, ReviewMark } from '@kiwiteach/shared';

/** Flag names in the API, and their columns. */
export const FLAG_COLUMNS = {
  outOfSyllabus: 'mark_out_of_syllabus',
  wrongAnswerKey: 'mark_wrong_answer_key',
  choicesIssue: 'mark_choices_issue',
  latexIssue: 'mark_latex_issue',
  figureIssue: 'mark_figure_issue',
  wrong: 'mark_wrong',
} as const satisfies Record<ReviewFlag, string>;

export const MARK_COLUMNS = [
  'm.id',
  'm.question_id',
  'm.mark_out_of_syllabus',
  'm.mark_wrong_answer_key',
  'm.mark_choices_issue',
  'm.mark_latex_issue',
  'm.mark_figure_issue',
  'm.mark_wrong',
  'm.mark_looks_good',
  'm.notes',
  'm.quality_rating',
  'm.difficulty',
  'm.review_duration_ms',
  'm.admin_status',
  'm.created_at',
] as const;

export type MarkRow = {
  id: string;
  question_id: string;
  notes: string | null;
  quality_rating: number | null;
  difficulty: string | null;
  review_duration_ms: number | null;
  admin_status: 'open' | 'approved' | 'dismissed';
  created_at: number;
  mark_looks_good: number;
} & Record<(typeof FLAG_COLUMNS)[ReviewFlag], number>;

/** Columns to write for a set of flags; "looks good" means no flag is set (as before). */
export function flagColumns(flags: Record<ReviewFlag, boolean>) {
  const columns = Object.fromEntries(
    Object.entries(FLAG_COLUMNS).map(([flag, column]) => [
      column,
      flags[flag as ReviewFlag] ? 1 : 0,
    ]),
  ) as Record<(typeof FLAG_COLUMNS)[ReviewFlag], 0 | 1>;
  return { ...columns, mark_looks_good: Object.values(flags).some(Boolean) ? 0 : 1 };
}

export function toReviewMark(m: MarkRow): ReviewMark {
  const flags = Object.fromEntries(
    Object.entries(FLAG_COLUMNS).map(([flag, column]) => [flag, m[column] === 1]),
  ) as Record<ReviewFlag, boolean>;
  return {
    id: m.id,
    questionId: m.question_id,
    flags,
    looksGood: m.mark_looks_good === 1,
    notes: m.notes ?? '',
    qualityRating: m.quality_rating,
    difficulty: m.difficulty,
    durationMs: m.review_duration_ms,
    status: m.admin_status,
    createdAt: m.created_at,
  };
}
