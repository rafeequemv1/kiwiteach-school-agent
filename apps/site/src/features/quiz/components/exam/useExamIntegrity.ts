import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect } from 'react';
import { type ExamEvent, INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT } from './examSessionUtils';

/**
 * Strict exam mode: integrity warnings, the fullscreen start gate, layout media queries and the
 * listeners that block copy/paste and shortcuts or warn when the student leaves fullscreen.
 */
export function useExamIntegrity({
  embedded,
  enableIntegrityWarnings,
  attemptId,
  testId,
  isSubmitted,
  currentQuestionIndex,
  fullscreenApiSupported,
  isMobileExam,
  isLgExamLayout,
  fullscreenGateOpen,
  questionMapOpen,
  saveDraftNow,
  setIntegrityWarningCount,
  setIntegrityWarning,
  setFullscreenGateOpen,
  setIsMobileExam,
  setIsLgExamLayout,
  setQuestionMapOpen,
  isSubmittedRef,
  integrityWarningCountRef,
  lastIntegrityEventAtRef,
  hasEnteredFullscreenRef,
  skipFullscreenRef,
}: {
  embedded: boolean;
  enableIntegrityWarnings: boolean;
  attemptId?: string | null;
  testId?: string | null;
  isSubmitted: boolean;
  currentQuestionIndex: number;
  fullscreenApiSupported: boolean;
  isMobileExam: boolean;
  isLgExamLayout: boolean;
  fullscreenGateOpen: boolean;
  questionMapOpen: boolean;
  saveDraftNow: (events?: ExamEvent[]) => Promise<void>;
  setIntegrityWarningCount: Dispatch<SetStateAction<number>>;
  setIntegrityWarning: Dispatch<SetStateAction<{ reason: string; eventType: string } | null>>;
  setFullscreenGateOpen: Dispatch<SetStateAction<boolean>>;
  setIsMobileExam: Dispatch<SetStateAction<boolean>>;
  setIsLgExamLayout: Dispatch<SetStateAction<boolean>>;
  setQuestionMapOpen: Dispatch<SetStateAction<boolean>>;
  isSubmittedRef: RefObject<boolean>;
  integrityWarningCountRef: RefObject<number>;
  lastIntegrityEventAtRef: RefObject<number>;
  hasEnteredFullscreenRef: RefObject<boolean>;
  skipFullscreenRef: RefObject<boolean>;
}) {
  const triggerIntegrityWarning = useCallback(
    (eventType: string, reason: string) => {
      if (!enableIntegrityWarnings || isSubmittedRef.current) return;
      const now = Date.now();
      if (now - lastIntegrityEventAtRef.current < 1000) return;
      lastIntegrityEventAtRef.current = now;

      const nextCount = integrityWarningCountRef.current + 1;
      integrityWarningCountRef.current = nextCount;
      setIntegrityWarningCount(nextCount);
      setIntegrityWarning(
        nextCount >= INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT ? null : { eventType, reason },
      );

      void saveDraftNow([
        {
          type: eventType,
          reason,
          at: new Date(now).toISOString(),
          questionIndex: currentQuestionIndex,
          warningCount: nextCount,
        },
      ]);
    },
    [currentQuestionIndex, enableIntegrityWarnings, saveDraftNow],
  );

  const enterFullscreenAndStart = useCallback(async () => {
    if (typeof document === 'undefined') {
      setFullscreenGateOpen(false);
      return;
    }
    if (!fullscreenApiSupported || isMobileExam) {
      skipFullscreenRef.current = true;
      hasEnteredFullscreenRef.current = true;
      setFullscreenGateOpen(false);
      await saveDraftNow([
        {
          type: 'exam_start',
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
        },
      ]);
      return;
    }
    const target = document.documentElement;
    try {
      await target.requestFullscreen();
      hasEnteredFullscreenRef.current = true;
      setFullscreenGateOpen(false);
      await saveDraftNow([
        {
          type: 'fullscreen_enter',
          at: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
        },
      ]);
    } catch {
      skipFullscreenRef.current = true;
      hasEnteredFullscreenRef.current = true;
      setFullscreenGateOpen(false);
    }
  }, [currentQuestionIndex, fullscreenApiSupported, isMobileExam, saveDraftNow]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = () => setIsMobileExam(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => {
      setIsLgExamLayout(mq.matches);
      if (mq.matches) setQuestionMapOpen(false);
    };
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    setFullscreenGateOpen(enableIntegrityWarnings && !embedded);
    hasEnteredFullscreenRef.current = false;
    skipFullscreenRef.current = false;
  }, [attemptId, embedded, enableIntegrityWarnings, testId]);

  useEffect(() => {
    if (!questionMapOpen || isLgExamLayout) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuestionMapOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [questionMapOpen, isLgExamLayout]);

  useEffect(() => {
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof document === 'undefined')
      return;
    const onFullscreenChange = () => {
      if (
        skipFullscreenRef.current ||
        fullscreenGateOpen ||
        !hasEnteredFullscreenRef.current ||
        document.fullscreenElement
      )
        return;
      triggerIntegrityWarning('fullscreen_exit', 'You exited fullscreen mode.');
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [embedded, enableIntegrityWarnings, fullscreenGateOpen, isSubmitted, triggerIntegrityWarning]);

  useEffect(() => {
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof document === 'undefined')
      return;

    const blockedEvents: Record<string, string> = {
      contextmenu: 'Right-click is disabled during the exam.',
      copy: 'Copy is disabled during the exam.',
      cut: 'Cut is disabled during the exam.',
      paste: 'Paste is disabled during the exam.',
    };

    const onBlockedEvent = (event: Event) => {
      event.preventDefault();
      triggerIntegrityWarning(
        event.type,
        blockedEvents[event.type] || 'This action is disabled during the exam.',
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;
      const blockedShortcut =
        (modifier && ['a', 'c', 'p', 's', 'u', 'v', 'x'].includes(key)) ||
        key === 'printscreen' ||
        key === 'f12';
      if (!blockedShortcut) return;
      event.preventDefault();
      triggerIntegrityWarning(
        'blocked_shortcut',
        `Keyboard shortcut ${event.key.toUpperCase()} is disabled during the exam.`,
      );
    };

    for (const type of Object.keys(blockedEvents)) document.addEventListener(type, onBlockedEvent);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      for (const type of Object.keys(blockedEvents))
        document.removeEventListener(type, onBlockedEvent);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [embedded, enableIntegrityWarnings, isSubmitted, triggerIntegrityWarning]);

  return { triggerIntegrityWarning, enterFullscreenAndStart };
}
