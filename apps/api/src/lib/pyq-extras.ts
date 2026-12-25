import { scoringOf } from '@kiwiteach/questions/scoring';
import { imageUrl } from './question-store';

/**
 * A table printed in the question with its headings ({head, rows}) and the words
 * printed under it (after); nothing for the old two lists.
 */
export function printedTable(
  json: string | null,
): { head: string[]; rows: string[][]; after?: string } | null {
  try {
    const m = JSON.parse(json ?? 'null') as {
      head?: unknown;
      rows?: unknown;
      after?: unknown;
    } | null;
    if (Array.isArray(m?.head) && Array.isArray(m?.rows)) {
      const rows = m.rows.map((r) => (Array.isArray(r) ? r.map(String) : []));
      const after = typeof m.after === 'string' ? m.after.trim() : '';
      return { head: m.head.map(String), rows, ...(after ? { after } : {}) };
    }
  } catch {
    // Unreadable tables are shown as none.
  }
  return null;
}

/** The explanation's diagram with its one-line note, for the questions that have one. */
export function explanationFigure(meta: string): { url: string; note?: string } | null {
  try {
    const figure = (
      JSON.parse(meta) as { explanation_figure?: { image?: unknown; note?: unknown } | null } | null
    )?.explanation_figure;
    if (typeof figure?.image !== 'string') return null;
    return {
      url: imageUrl(figure.image),
      ...(typeof figure.note === 'string' && figure.note ? { note: figure.note } : {}),
    };
  } catch {
    return null;
  }
}

/** The paper's own marking and the explanation's diagram, for the questions that have them. */
export function paperExtras(r: {
  question_type: string;
  answer: string | null;
  match_columns: string | null;
  meta: string;
}) {
  const scoring = scoringOf(r.question_type, r.answer, r.meta);
  const table = printedTable(r.match_columns);
  const figure = explanationFigure(r.meta);
  return {
    ...(table ? { table } : {}),
    ...(scoring ? { scoring } : {}),
    ...(figure ? { explanation_figure: figure } : {}),
  };
}
