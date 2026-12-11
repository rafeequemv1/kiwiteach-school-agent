import type { Answers, AttemptResult, StudentResult } from '@kiwiteach/shared';
import { type AttemptRow, integrityOf } from './exam-info';
import type { AnswerKey } from './grade';

/** A teacher's results page: one row per student (latest attempt, best score), and question stats. */

function result(a: AttemptRow): AttemptResult {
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
    integrity: integrityOf(a),
  };
}

/** Groups attempts by student, best first; each student's latest attempt leads their row. */
export function studentResults(attempts: AttemptRow[]): StudentResult[] {
  const byUser = new Map<string, AttemptRow[]>();
  for (const a of attempts) byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), a]);
  const rows = [...byUser.values()].map((list) => {
    const sorted = [...list].sort((x, y) => y.attempt_no - x.attempt_no);
    const latest = sorted[0] as AttemptRow;
    const scores = sorted.flatMap((a) => (a.score === null ? [] : [a.score]));
    return {
      ...result(latest),
      studentName: latest.student_name,
      attempts: sorted.length,
      bestScore: scores.length ? Math.max(...scores) : null,
      previous: sorted.slice(1).map(result),
    };
  });
  return rows.sort(
    (a, b) => (b.bestScore ?? -Infinity) - (a.bestScore ?? -Infinity) || a.startedAt - b.startedAt,
  );
}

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
      if (key?.[id] === chosen) t.correct++;
      tally.set(id, t);
    }
  }
  return tally;
}
