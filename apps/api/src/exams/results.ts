import type { Answers, AttemptResult, StudentResult } from '@kiwiteach/shared';
import { type AttemptRow, integrityOf, partialOf } from './exam-info';
import { type AnswerKey, markOne } from './grade';

/** A teacher's results page: one row per student (latest attempt, best score), and question stats. */

function result(a: AttemptRow, questionCount: number): AttemptResult {
  return {
    attemptNo: a.attempt_no,
    status: a.status,
    startedAt: a.started_at,
    deadline: a.deadline,
    submittedAt: a.submitted_at,
    submittedBy: a.submitted_by,
    score: a.score,
    correct: a.correct_count,
    wrong: a.wrong_count,
    unattempted: a.unattempted_count,
    ...partialOf(questionCount, a),
    integrity: integrityOf(a),
  };
}

/** Groups attempts by student, best first; each student's latest attempt leads their row. */
export function studentResults(attempts: AttemptRow[], questionCount: number): StudentResult[] {
  const byUser = new Map<string, AttemptRow[]>();
  for (const a of attempts) byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), a]);
  const rows = [...byUser.values()].map((list) => {
    const sorted = [...list].sort((x, y) => y.attempt_no - x.attempt_no);
    const latest = sorted[0] as AttemptRow;
    const scores = sorted.flatMap((a) => (a.score === null ? [] : [a.score]));
    return {
      ...result(latest, questionCount),
      studentName: latest.student_name,
      attempts: sorted.length,
      bestScore: scores.length ? Math.max(...scores) : null,
      previous: sorted.slice(1).map((a) => result(a, questionCount)),
    };
  });
  return rows.sort(
    (a, b) => (b.bestScore ?? -Infinity) - (a.bestScore ?? -Infinity) || a.startedAt - b.startedAt,
  );
}

/** Only whether an answer is right is asked here, not its marks. */
const ANY_MARKING = { correct: 1, wrong: 0 };

/** How many students answered each question, and how many got it right (latest attempts). */
export function questionTally(attempts: AttemptRow[], key: AnswerKey | undefined) {
  const latest = new Map<string, AttemptRow>();
  for (const a of attempts) {
    const seen = latest.get(a.user_id);
    if (!seen || a.attempt_no > seen.attempt_no) latest.set(a.user_id, a);
  }
  const tally = new Map<string, { answered: number; correct: number }>();
  for (const a of latest.values()) {
    if (!a.answers) continue;
    for (const [id, chosen] of Object.entries(JSON.parse(a.answers) as Answers)) {
      const t = tally.get(id) ?? { answered: 0, correct: 0 };
      t.answered++;
      const entry = key?.[id];
      if (entry !== undefined && markOne(entry, chosen, ANY_MARKING).state === 'correct') {
        t.correct++;
      }
      tally.set(id, t);
    }
  }
  return tally;
}
