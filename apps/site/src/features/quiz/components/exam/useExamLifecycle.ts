import { type Dispatch, type RefObject, type SetStateAction, useEffect } from 'react';
import {
  AUTOSAVE_DEBOUNCE_MS,
  AUTOSAVE_INTERVAL_MS,
  type ConnectionState,
  type ExamEvent,
  INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT,
} from './examSessionUtils';

type FinalizeSubmit = (auto: boolean, reason?: 'manual' | 'timeout' | 'integrity') => Promise<void>;

/**
 * Effects that run while the exam is open: integrity auto-submit, the server-synced timer,
 * autosave, offline handling, focus/visibility warnings, the leave-page guard and visited marks.
 */
export function useExamLifecycle({
  embedded,
  enableIntegrityWarnings,
  attemptId,
  isSubmitted,
  answers,
  currentQuestionIndex,
  integrityWarningCount,
  onExit,
  saveDraftNow,
  writeLocalDraft,
  mapDisplayAnswersToServer,
  getServerRemainingSeconds,
  triggerIntegrityWarning,
  setIntegrityWarning,
  setTimeLeft,
  setConnectionState,
  setVisited,
  finalizeRef,
  answersRef,
  integrityWarningCountRef,
  integrityAutoSubmittedRef,
  blurWarningTimerRef,
}: {
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  attemptId?: string | null;
  isSubmitted: boolean;
  answers: Record<number, number>;
  currentQuestionIndex: number;
  integrityWarningCount: number;
  onExit: () => void;
  saveDraftNow: (events?: ExamEvent[]) => Promise<void>;
  writeLocalDraft: (serverAnswers: Record<number, number | undefined>) => void;
  mapDisplayAnswersToServer: (
    displayAnswers: Record<number, number | undefined>,
  ) => Record<number, number | undefined>;
  getServerRemainingSeconds: () => number | null;
  triggerIntegrityWarning: (eventType: string, reason: string) => void;
  setIntegrityWarning: Dispatch<SetStateAction<{ reason: string; eventType: string } | null>>;
  setTimeLeft: Dispatch<SetStateAction<number>>;
  setConnectionState: Dispatch<SetStateAction<ConnectionState>>;
  setVisited: Dispatch<SetStateAction<Set<number>>>;
  finalizeRef: RefObject<FinalizeSubmit>;
  answersRef: RefObject<Record<number, number>>;
  integrityWarningCountRef: RefObject<number>;
  integrityAutoSubmittedRef: RefObject<boolean>;
  blurWarningTimerRef: RefObject<number | null>;
}) {
  useEffect(() => {
    if (
      !enableIntegrityWarnings ||
      isSubmitted ||
      integrityAutoSubmittedRef.current ||
      integrityWarningCount < INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT
    ) {
      return;
    }

    integrityAutoSubmittedRef.current = true;
    setIntegrityWarning(null);
    void (async () => {
      await saveDraftNow([
        {
          type: 'integrity_auto_submit',
          reason: `Reached ${INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT} exam integrity warnings.`,
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
          warningCount: integrityWarningCount,
        },
      ]);
      await finalizeRef.current(true, 'integrity');
    })();
  }, [
    currentQuestionIndex,
    enableIntegrityWarnings,
    integrityWarningCount,
    isSubmitted,
    saveDraftNow,
  ]);

  useEffect(() => {
    const remaining = getServerRemainingSeconds();
    if (remaining !== null) setTimeLeft(remaining);
  }, [getServerRemainingSeconds]);

  useEffect(() => {
    if (!attemptId || isSubmitted) return;
    const timeout = window.setTimeout(() => {
      void saveDraftNow();
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [answers, attemptId, isSubmitted, saveDraftNow]);

  useEffect(() => {
    if (!attemptId || isSubmitted) return;
    const interval = window.setInterval(() => {
      void saveDraftNow();
    }, AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [attemptId, isSubmitted, saveDraftNow]);

  useEffect(() => {
    if (!attemptId || isSubmitted || typeof window === 'undefined') return;

    const onOffline = () => {
      writeLocalDraft(mapDisplayAnswersToServer(answersRef.current));
      setConnectionState('offline');
    };
    const onOnline = () => {
      setConnectionState('syncing');
      void saveDraftNow([
        {
          type: 'network_reconnected',
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
        },
      ]);
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [
    attemptId,
    currentQuestionIndex,
    isSubmitted,
    mapDisplayAnswersToServer,
    saveDraftNow,
    writeLocalDraft,
  ]);

  useEffect(() => {
    if (!enableIntegrityWarnings || isSubmitted || embedded || typeof document === 'undefined')
      return;

    const clearBlurTimer = () => {
      if (blurWarningTimerRef.current !== null) {
        window.clearTimeout(blurWarningTimerRef.current);
        blurWarningTimerRef.current = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearBlurTimer();
        triggerIntegrityWarning('visibility_hidden', 'You left or minimized the exam window.');
      }
    };

    const onBlur = () => {
      if (document.visibilityState === 'hidden') return;
      clearBlurTimer();
      blurWarningTimerRef.current = window.setTimeout(() => {
        triggerIntegrityWarning('window_blur', 'The exam window lost focus.');
      }, 1200);
    };

    const onFocus = clearBlurTimer;
    const onPageHide = () => {
      triggerIntegrityWarning('pagehide', 'The exam page was backgrounded or closed.');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearBlurTimer();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur-sm', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [embedded, enableIntegrityWarnings, isSubmitted, triggerIntegrityWarning]);

  useEffect(() => {
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof window === 'undefined')
      return;

    const confirmMessage =
      'Your online exam is still in progress. Are you sure you want to leave this exam?';
    window.history.pushState({ kiwiExamGuard: true }, '', window.location.href);

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = confirmMessage;
      void saveDraftNow([
        {
          type: 'beforeunload_attempt',
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
          warningCount: integrityWarningCountRef.current,
        },
      ]);
      return confirmMessage;
    };

    const onPopState = () => {
      const shouldLeave = window.confirm(confirmMessage);
      if (shouldLeave) {
        void saveDraftNow([
          {
            type: 'browser_back_confirmed',
            at: new Date().toISOString(),
            questionIndex: currentQuestionIndex,
            warningCount: integrityWarningCountRef.current,
          },
        ]);
        onExit();
        return;
      }

      window.history.pushState({ kiwiExamGuard: true }, '', window.location.href);
      void saveDraftNow([
        {
          type: 'browser_back_cancelled',
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
          warningCount: integrityWarningCountRef.current,
        },
      ]);
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('popstate', onPopState);
    };
  }, [currentQuestionIndex, embedded, enableIntegrityWarnings, isSubmitted, onExit, saveDraftNow]);

  useEffect(() => {
    if (isSubmitted) return;
    const timer = setInterval(() => {
      const serverRemaining = getServerRemainingSeconds();
      if (serverRemaining !== null) {
        setTimeLeft(serverRemaining);
        if (serverRemaining <= 0) {
          clearInterval(timer);
          void finalizeRef.current(true, 'timeout');
        }
        return;
      }
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void finalizeRef.current(true, 'timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [getServerRemainingSeconds, isSubmitted]);

  useEffect(() => {
    setVisited((prev) => {
      const next = new Set(prev);
      next.add(currentQuestionIndex);
      return next;
    });
  }, [currentQuestionIndex]);
}
