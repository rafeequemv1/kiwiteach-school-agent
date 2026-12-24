import { renderExact } from '@kiwiteach/questions/exact';
import { parsePseudoLatexAndMathAllowTables } from '@kiwiteach/questions/latex';
import type { Question } from '../../types';

/**
 * How a question's texts become HTML: papers with their own marking were typed
 * and checked by us and are drawn exactly as written; other questions go
 * through the repairing parser, as before.
 */
export const textRenderer = (q: Pick<Question, 'scoring'>): ((text: string) => string) =>
  q.scoring ? renderExact : parsePseudoLatexAndMathAllowTables;
