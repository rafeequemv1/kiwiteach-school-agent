import { type Scoring, scoringOf, storedKey } from '@kiwiteach/questions/scoring';
import type { BankQuestion } from '@kiwiteach/shared';
import { sql } from 'kysely';
import { explanationFigure, printedTable } from './pyq-extras';

/**
 * What a stored question has beyond one right option and two matching lists:
 * a typed number or several right options as its answer, a printed table, and
 * a diagram in its explanation.
 */

/**
 * SQL: the question is answered with one option (on `questions as q`). The one
 * place that keeps typed-number and several-option questions out of what
 * cannot take them yet: student practice, and bank questions mixed into an AI
 * draft.
 */
export const oneOptionSql = sql<boolean>`(q.question_type not in ('numeric', 'mcq_multi'))`;

type Extras = Pick<
  BankQuestion,
  'acceptedOptions' | 'acceptedNumbers' | 'matchTable' | 'explanationFigure'
>;

/** The accepted options or numbers of the two kinds that have no single right option. */
function acceptedAnswers(
  r: { question_type: string; answer: string | null; meta: string },
  optionCount: number,
): Extras {
  const kind =
    r.question_type === 'numeric' ? 'number' : r.question_type === 'mcq_multi' ? 'multi' : null;
  if (!kind) return {};
  // A past-paper question cancelled, or given to everyone, has no answer to mark against.
  const scoring: Scoring | null = scoringOf(r.question_type, r.answer, r.meta);
  if (scoring?.given) return {};
  const { keys = [], ranges = [] } = storedKey(kind, r.answer);
  if (kind === 'number') return ranges.length > 0 ? { acceptedNumbers: ranges } : {};
  const sets = keys.filter((k) => k.length > 0 && k.every((i) => i < optionCount));
  return sets.length > 0 ? { acceptedOptions: sets } : {};
}

export function questionExtras(
  r: { question_type: string; answer: string | null; match_columns: string | null; meta: string },
  optionCount: number,
): Extras {
  const table = printedTable(r.match_columns);
  const figure = explanationFigure(r.meta);
  return {
    ...acceptedAnswers(r, optionCount),
    ...(table && { matchTable: table }),
    ...(figure && { explanationFigure: figure }),
  };
}
