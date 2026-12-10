import { type Dispatch, type RefObject, type SetStateAction, useCallback, useRef } from 'react';
import {
  autoSubmitStaggerMs,
  DEFAULT_GRACE_SECONDS,
  withSubmitRetry,
} from '../../services/examSubmitRetry';
import {
  type SubmitAttemptResult,
  submitOnlineExamAttempt,
  submitTestAttempt,
} from '../../services/studentTestService';
import type { Question } from '../../types';

/** Submits the attempt (by the student, on time-up or after too many integrity warnings). */
export function useExamSubmit({
  questions,
  attemptId,
  testId,
  endsAt,
  graceSeconds,
  initialSeconds,
  answers,
  mapDisplayAnswersToServer,
  writeLocalDraft,
  clearLocalDraft,
  setIsSubmitted,
  setIsSavingResult,
  setServerSummary,
  isSubmittedRef,
  timeLeftRef,
  serverOffsetMsRef,
}: {
  questions: Question[];
  attemptId?: string | null;
  testId?: string | null;
  endsAt?: string | null;
  graceSeconds?: number | null;
  initialSeconds: number;
  answers: Record<number, number>;
  mapDisplayAnswersToServer: (
    displayAnswers: Record<number, number | undefined>,
  ) => Record<number, number | undefined>;
  writeLocalDraft: (serverAnswers: Record<number, number | undefined>) => void;
  clearLocalDraft: () => void;
  setIsSubmitted: Dispatch<SetStateAction<boolean>>;
  setIsSavingResult: Dispatch<SetStateAction<boolean>>;
  setServerSummary: Dispatch<SetStateAction<SubmitAttemptResult | null>>;
  isSubmittedRef: RefObject<boolean>;
  timeLeftRef: RefObject<number>;
  serverOffsetMsRef: RefObject<number>;
}) {
  const finalizeSubmit = useCallback(
    /** `reason: 'timeout'` = timer reached 0 (everyone at once under strict common end). */
    async (
      auto: boolean,
      reason: 'manual' | 'timeout' | 'integrity' = auto ? 'timeout' : 'manual',
    ) => {
      if (isSubmittedRef.current) return;
      if (!auto && !window.confirm('Are you sure you want to submit your test?')) return;
      if (!testId && !attemptId) {
        isSubmittedRef.current = true;
        setIsSubmitted(true);
        return;
      }
      isSubmittedRef.current = true;
      setIsSavingResult(true);
      const elapsed = Math.max(0, initialSeconds - timeLeftRef.current);
      try {
        const answersForSubmit = mapDisplayAnswersToServer(answers);
        writeLocalDraft(answersForSubmit);
        let summary: SubmitAttemptResult;
        if (attemptId) {
          // Answers are frozen above; spread time-up submits across the grace window so a whole
          // class does not hit the server in the same second.
          if (reason === 'timeout') {
            const stagger = autoSubmitStaggerMs(graceSeconds);
            if (stagger > 0) await new Promise((resolve) => window.setTimeout(resolve, stagger));
          }
          // Retry transient failures until shortly before the server stops accepting the submit.
          const graceMs = (graceSeconds ?? DEFAULT_GRACE_SECONDS) * 1000;
          const deadlineMs = endsAt
            ? new Date(endsAt).getTime() + graceMs - serverOffsetMsRef.current - 2000
            : null;
          summary = await withSubmitRetry(
            () => submitOnlineExamAttempt(attemptId, answersForSubmit, questions.length, auto),
            {
              deadlineMs,
              onRetry: (n, err) =>
                console.warn(
                  `Online exam submit failed (try ${n}), retrying:`,
                  err instanceof Error ? err.message : err,
                ),
            },
          );
        } else {
          summary = await submitTestAttempt(
            testId || '',
            answersForSubmit,
            questions.length,
            elapsed,
          );
        }
        setServerSummary(summary);
        clearLocalDraft();
        setIsSavingResult(false);
        setIsSubmitted(true);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Could not save your result';
        isSubmittedRef.current = false;
        setIsSavingResult(false);
        alert(msg);
      }
    },
    [
      attemptId,
      testId,
      answers,
      clearLocalDraft,
      mapDisplayAnswersToServer,
      questions.length,
      initialSeconds,
      writeLocalDraft,
      graceSeconds,
      endsAt,
    ],
  );

  const finalizeRef = useRef(finalizeSubmit);
  finalizeRef.current = finalizeSubmit;

  return { finalizeSubmit, finalizeRef };
}
