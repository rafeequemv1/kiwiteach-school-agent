/**
 * The public website only runs practice sessions, which are scored in the
 * browser. Saved and online exams belong to the signed-in app (/app), so the
 * calls the shared exam screens make answer with this error here.
 */
const IN_APP_ONLY = 'Online exams are available in the KiwiTeach app.';

export type SubmitAttemptResult = {
  attempt_id: string;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  unanswered_count: number;
  attempted_count: number;
  question_count: number;
  status?: string;
};

export async function submitTestAttempt(
  _testId: string,
  _answersByIndex: Record<number, number | undefined>,
  _questionCount: number,
  _durationSeconds?: number | null,
): Promise<SubmitAttemptResult> {
  throw new Error(IN_APP_ONLY);
}

export async function saveOnlineExamDraft(
  _attemptId: string,
  _answersByIndex: Record<number, number | undefined>,
  _questionCount?: number,
  _events: Array<Record<string, unknown>> = [],
): Promise<void> {
  throw new Error(IN_APP_ONLY);
}

export async function submitOnlineExamAttempt(
  _attemptId: string,
  _answersByIndex: Record<number, number | undefined>,
  _questionCount: number,
  _auto = false,
): Promise<SubmitAttemptResult> {
  throw new Error(IN_APP_ONLY);
}
