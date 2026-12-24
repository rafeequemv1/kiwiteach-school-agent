import { scoringOf } from '@kiwiteach/questions/scoring';
import { imageUrl } from './question-store';

/**
 * A table printed in the question with its headings ({head, rows}) and the words
 * printed under it (after); nothing for the old two lists.
 */
function printedTable(json: string | null): {
  table?: { head: string[]; rows: string[][]; after?: string };
} {
  try {
    const m = JSON.parse(json ?? 'null') as {
      head?: unknown;
      rows?: unknown;
      after?: unknown;
    } | null;
    if (Array.isArray(m?.head) && Array.isArray(m?.rows)) {
      const rows = m.rows.map((r) => (Array.isArray(r) ? r.map(String) : []));
      const after = typeof m.after === 'string' ? m.after.trim() : '';
      return { table: { head: m.head.map(String), rows, ...(after ? { after } : {}) } };
    }
  } catch {
    // Unreadable tables are shown as none.
  }
  return {};
}

/** The paper's own marking and the explanation's diagram, for the questions that have them. */
export function paperExtras(r: {
  question_type: string;
  answer: string | null;
  match_columns: string | null;
  meta: string;
}) {
  const scoring = scoringOf(r.question_type, r.answer, r.meta);
  let figure: { image?: unknown; note?: unknown } | null | undefined;
  try {
    figure = (JSON.parse(r.meta) as { explanation_figure?: typeof figure }).explanation_figure;
  } catch {
    figure = null;
  }
  return {
    ...printedTable(r.match_columns),
    ...(scoring ? { scoring } : {}),
    ...(typeof figure?.image === 'string'
      ? {
          explanation_figure: {
            url: imageUrl(figure.image),
            ...(typeof figure.note === 'string' && figure.note ? { note: figure.note } : {}),
          },
        }
      : {}),
  };
}
