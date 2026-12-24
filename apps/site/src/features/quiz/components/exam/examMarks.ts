import { isAnswered, type Mark, markAnswer, type PaperAnswer } from '@kiwiteach/questions/scoring';
import type { Question } from '../../types';

/** Typed numbers, several options and grids, by question; one chosen option stays in `answers`. */
export type PaperAnswers = Record<number, PaperAnswer>;

/** True when the question is answered with something other than one option. */
export const isPaperQuestion = (q: Question | undefined): boolean =>
  !!q?.scoring && q.scoring.kind !== 'single';

function given(q: Question, option: number | undefined, paper: PaperAnswer | undefined) {
  if (isPaperQuestion(q)) return paper;
  return option === undefined ? undefined : { picks: [option] };
}

export function hasAnswer(
  q: Question | undefined,
  option: number | undefined,
  paper: PaperAnswer | undefined,
): boolean {
  return q ? isAnswered(given(q, option, paper)) : false;
}

/** One question's marks: by its paper's rules, or +4 / −1 when it has none. */
export function markQuestion(
  q: Question,
  option: number | undefined,
  paper?: PaperAnswer | undefined,
): Mark {
  if (q.scoring) return markAnswer(q.scoring, given(q, option, paper));
  if (option === undefined || q.correctIndex < 0) return { state: 'skipped', marks: 0, max: 4 };
  return option === q.correctIndex
    ? { state: 'correct', marks: 4, max: 4 }
    : { state: 'wrong', marks: -1, max: 4 };
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** The result beside a question in review: "Correct · +4". */
export function outcomeText(q: Question, mark: Mark, answered: boolean) {
  if (q.scoring?.given === 'all') return { text: 'Marks given to all', tone: 'text-zinc-500' };
  if (q.scoring?.given === 'cancelled') return { text: 'Cancelled', tone: 'text-zinc-500' };
  if (q.scoring?.given === 'drawing') {
    return { text: 'Drawing task · not marked here', tone: 'text-zinc-500' };
  }
  const { scoring } = q;
  const keyed = scoring ? !!(scoring.keys ?? scoring.ranges ?? scoring.rows) : q.correctIndex >= 0;
  if (!keyed) return { text: 'No answer key for this question', tone: 'text-zinc-500' };
  if (!answered) return { text: 'Not answered · 0', tone: 'text-zinc-500' };
  if (mark.state === 'correct') {
    return { text: `Correct · ${signed(mark.marks)}`, tone: 'text-emerald-700' };
  }
  if (mark.state === 'partial') {
    return { text: `Partly correct · ${signed(mark.marks)}`, tone: 'text-amber-700' };
  }
  return { text: `Wrong · ${signed(mark.marks)}`, tone: 'text-rose-700' };
}

/** How the question is marked, shown under its number: "+4, −2, part marks". */
export function marksText(q: Question): string | null {
  const s = q.scoring;
  if (!s) return null;
  if (s.given === 'drawing') return `${s.full} marks in the exam`;
  if (s.row)
    return `${signed(s.row.right)} for each right row, ${signed(s.row.wrong)} for a wrong one`;
  return `${signed(s.full)} / ${signed(s.wrong)}${s.perOption ? ', part marks' : ''}`;
}

/** The whole test's marks and counts. */
export function totalMarks(
  questions: readonly Question[],
  answers: Record<number, number>,
  paperAnswers: PaperAnswers,
) {
  const total = { score: 0, max: 0, correct: 0, partial: 0, wrong: 0, attempted: 0 };
  questions.forEach((q, i) => {
    const mark = markQuestion(q, answers[i], paperAnswers[i]);
    total.score += mark.marks;
    total.max += mark.max;
    if (hasAnswer(q, answers[i], paperAnswers[i])) total.attempted += 1;
    if (mark.state === 'correct') total.correct += 1;
    else if (mark.state === 'partial') total.partial += 1;
    else if (mark.state === 'wrong') total.wrong += 1;
  });
  return total;
}

/** The line beside the total, when the test is not marked +4 / −1. */
export function markingNote(questions: readonly Question[]): string | undefined {
  if (!questions.some((q) => q.scoring)) return undefined;
  return questions.some((q) => q.scoring?.plain)
    ? 'The official file does not print this paper’s marks: 1 for each right answer here'
    : 'Marked by the rules of this paper';
}

/** Options after a click: chosen or taken away again. */
export function togglePick(answer: PaperAnswer | undefined, option: number): PaperAnswer {
  const picks = answer && 'picks' in answer ? answer.picks : [];
  return {
    picks: picks.includes(option)
      ? picks.filter((x) => x !== option)
      : [...picks, option].sort((a, b) => a - b),
  };
}
