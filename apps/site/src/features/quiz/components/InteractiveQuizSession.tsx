import { ArrowRight as ArrowRightIcon, Bookmark as BookmarkIcon, Check as CheckIcon, CheckCheck as CheckCheckIcon, Clock as ClockIcon, Map as MapIcon, School as SchoolIcon, User as UserIcon, X as XIcon } from 'lucide-react';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Question } from '../types';
import { parsePseudoLatexAndMathAllowTables } from '../../../utils/latexParser';
import { renderWithSmiles } from '../../../utils/smilesRenderer';
import {
  isMatchingQuestionType,
  matchingCellHasLeadingLabel,
  matchingColARowLabel,
  matchingColBRowLabel,
  resolveMatchingPaperColumns,
} from '../../../utils/matchingPaperColumns';
import {
  saveOnlineExamDraft,
  submitOnlineExamAttempt,
  submitTestAttempt,
  type SubmitAttemptResult,
} from '../services/studentTestService';
import { autoSubmitStaggerMs, DEFAULT_GRACE_SECONDS, withSubmitRetry } from '../services/examSubmitRetry';
import { hasOptionImageUrls, normalizeOptionImageUrls, optionImageUrlsAt, type OptionImageUrlMap } from '../../../utils/optionImageUrls';
import {
  figureGridClassName,
  resolveFigureGridKind,
  resolveFigureLayout,
  resolveStemImageSlotsForDisplay,
} from '../../../utils/questionFigures';
import { QuestionFigureGrid } from './QuestionFigureGrid';
import { comparePaperSubjectSections } from '../utils/paperSubjectLabel';

interface InteractiveQuizSessionProps {
  questions: Question[];
  onExit: () => void;
  topic: string;
  /** When set, answers are scored on the server and stored in `online_test_attempts` / `online_test_attempt_responses`. */
  testId?: string | null;
  /** Strict online exam attempt created by `start_online_exam`. */
  attemptId?: string | null;
  /** Server timestamp returned with the attempt; used to correct device clock drift. */
  serverNow?: string | null;
  /** Server-owned attempt end time. */
  endsAt?: string | null;
  /** Server grace window after `endsAt` during which submit is still accepted (default 30). */
  graceSeconds?: number | null;
  /** Draft answers restored by the start/resume RPC. */
  initialAnswers?: Record<number, number>;
  /** Total time for the exam in seconds (default: 60s per question). */
  examDurationSeconds?: number;
  /** Warn and log when the student leaves the exam tab/window. */
  enableIntegrityWarnings?: boolean;
  /** Label for the primary button after submit (default: Return to Dashboard). */
  exitButtonLabel?: string;
  /** Inline centered card (e.g. NEET landing) instead of full-screen takeover. */
  layout?: 'fullscreen' | 'embedded';
}

type QuestionStatus = 'not_visited' | 'not_answered' | 'answered' | 'marked' | 'marked_answered';

const INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT = 3;
/** Debounce before persisting answer changes to the server (reduces RPC volume at scale). */
const AUTOSAVE_DEBOUNCE_MS = 4000;
/** Periodic autosave while an attempt is in progress. */
const AUTOSAVE_INTERVAL_MS = 45000;

const alpha = (n: number) => String.fromCharCode(65 + n);

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = Math.imul(1664525, state) + 1013904223;
    return ((state >>> 0) / 4294967296);
  };
}

function shuffleIndexes(length: number, seed: string): number[] {
  const order = Array.from({ length }, (_, idx) => idx);
  const random = seededRandom(hashSeed(seed));
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function reorderOptionImageUrls(raw: unknown, optionOrder: number[]): OptionImageUrlMap | null {
  const original = normalizeOptionImageUrls(raw);
  const mapped = optionOrder.reduce<OptionImageUrlMap>((acc, originalIdx, displayIdx) => {
    const url = original[String(originalIdx)];
    if (url) acc[String(displayIdx)] = url;
    return acc;
  }, {});
  return Object.keys(mapped).length > 0 ? mapped : null;
}

function resolveExamSectionLabel(question: Question): string {
  const subject = (question.sourceSubjectName || '').trim();
  if (/biology/i.test(subject) && question.sourceBiologyBranch) {
    return question.sourceBiologyBranch === 'botany' ? 'Botany' : 'Zoology';
  }
  return subject || 'General';
}

const InteractiveQuizSession: React.FC<InteractiveQuizSessionProps> = ({
  questions,
  onExit,
  topic,
  testId,
  attemptId,
  serverNow,
  endsAt,
  graceSeconds,
  initialAnswers,
  examDurationSeconds,
  enableIntegrityWarnings = false,
  exitButtonLabel = 'Return to Dashboard',
  layout = 'fullscreen',
}) => {
  const embedded = layout === 'embedded';
  const parseQ = (s: string) => parsePseudoLatexAndMathAllowTables(s);
  const initialSeconds = Math.max(
    60,
    examDurationSeconds ?? questions.length * 60
  );
  const shouldShuffleExam = enableIntegrityWarnings && !embedded;
  const examShuffleSeed = attemptId || testId || `${topic}:${questions.length}`;
  const { displayQuestions, questionOrder, optionOrders } = useMemo(() => {
    // Sort into NEET subject order first so section buckets stay contiguous
    // (avoids Chemistry rows landing inside a Physics nav block when order is mixed).
    const sectionSortedIndexes = Array.from({ length: questions.length }, (_, idx) => idx).sort(
      (a, b) =>
        comparePaperSubjectSections(
          resolveExamSectionLabel(questions[a]),
          resolveExamSectionLabel(questions[b])
        )
    );
    const contiguousSections: Array<{ label: string; indexes: number[] }> = [];
    sectionSortedIndexes.forEach((originalIdx) => {
      const label = resolveExamSectionLabel(questions[originalIdx]);
      const last = contiguousSections[contiguousSections.length - 1];
      if (!last || last.label !== label) contiguousSections.push({ label, indexes: [originalIdx] });
      else last.indexes.push(originalIdx);
    });

    const orderedQuestionIndexes = shouldShuffleExam
      ? contiguousSections.flatMap((section, sectionIdx) => {
          const localOrder = shuffleIndexes(
            section.indexes.length,
            `${examShuffleSeed}:section:${section.label}:${sectionIdx}`
          );
          return localOrder.map((localIdx) => section.indexes[localIdx]);
        })
      : sectionSortedIndexes;

    const optionIndexOrders = orderedQuestionIndexes.map((originalQuestionIdx, displayQuestionIdx) => {
      const optionCount = questions[originalQuestionIdx]?.options?.length || 0;
      return shouldShuffleExam
        ? shuffleIndexes(optionCount, `${examShuffleSeed}:options:${originalQuestionIdx}:${displayQuestionIdx}`)
        : Array.from({ length: optionCount }, (_, idx) => idx);
    });

    return {
      displayQuestions: orderedQuestionIndexes.map((originalQuestionIdx, displayQuestionIdx) => {
        const original = questions[originalQuestionIdx];
        const optionOrder = optionIndexOrders[displayQuestionIdx] || [];
        const correctIndex = typeof original.correctIndex === 'number'
          ? optionOrder.indexOf(original.correctIndex)
          : -1;
        return {
          ...original,
          options: optionOrder.map((optionIdx) => original.options[optionIdx]),
          optionImageUrls: reorderOptionImageUrls(original.optionImageUrls || original.option_image_urls, optionOrder),
          option_image_urls: reorderOptionImageUrls(original.option_image_urls || original.optionImageUrls, optionOrder),
          optionFigurePrompts: Array.isArray(original.optionFigurePrompts)
            ? optionOrder.map((optionIdx) => original.optionFigurePrompts?.[optionIdx] || '')
            : original.optionFigurePrompts,
          correctIndex: correctIndex >= 0 ? correctIndex : original.correctIndex,
        };
      }),
      questionOrder: orderedQuestionIndexes,
      optionOrders: optionIndexOrders,
    };
  }, [embedded, enableIntegrityWarnings, examShuffleSeed, questions, shouldShuffleExam]);

  const mapDisplayAnswersToServer = useCallback(
    (displayAnswers: Record<number, number | undefined>): Record<number, number | undefined> => {
      const mapped: Record<number, number | undefined> = {};
      Object.entries(displayAnswers).forEach(([displayQuestionKey, displayOptionValue]) => {
        const displayQuestionIdx = Number(displayQuestionKey);
        const displayOptionIdx = Number(displayOptionValue);
        if (!Number.isInteger(displayQuestionIdx) || !Number.isInteger(displayOptionIdx)) return;
        const originalQuestionIdx = questionOrder[displayQuestionIdx];
        const originalOptionIdx = optionOrders[displayQuestionIdx]?.[displayOptionIdx];
        if (originalQuestionIdx === undefined || originalOptionIdx === undefined) return;
        mapped[originalQuestionIdx] = originalOptionIdx;
      });
      return mapped;
    },
    [optionOrders, questionOrder]
  );

  const mapServerAnswersToDisplay = useCallback(
    (serverAnswers?: Record<number, number>): Record<number, number> => {
      if (!serverAnswers) return {};
      const mapped: Record<number, number> = {};
      questionOrder.forEach((originalQuestionIdx, displayQuestionIdx) => {
        const originalOptionIdx = serverAnswers[originalQuestionIdx];
        if (originalOptionIdx === undefined) return;
        const displayOptionIdx = optionOrders[displayQuestionIdx]?.indexOf(originalOptionIdx) ?? -1;
        if (displayOptionIdx >= 0) mapped[displayQuestionIdx] = displayOptionIdx;
      });
      return mapped;
    },
    [optionOrders, questionOrder]
  );

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [visited, setVisited] = useState<Set<number>>(new Set([0]));
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [timeLeft, setTimeLeft] = useState(initialSeconds); 
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSavingResult, setIsSavingResult] = useState(false);
  const [autosaveState, setAutosaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [serverSummary, setServerSummary] = useState<SubmitAttemptResult | null>(null);
  const [questionMapOpen, setQuestionMapOpen] = useState(false);
  const [integrityWarningCount, setIntegrityWarningCount] = useState(0);
  const [integrityWarning, setIntegrityWarning] = useState<{ reason: string; eventType: string } | null>(null);
  const [fullscreenGateOpen, setFullscreenGateOpen] = useState(() => enableIntegrityWarnings && !embedded);
  const [hasAcceptedExamRules, setHasAcceptedExamRules] = useState(false);
  const [connectionState, setConnectionState] = useState<'online' | 'offline' | 'syncing' | 'saved-local'>(
    () => (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online')
  );
  const [isLgExamLayout, setIsLgExamLayout] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  const [isMobileExam, setIsMobileExam] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const fullscreenApiSupported =
    typeof document !== 'undefined' && typeof document.documentElement.requestFullscreen === 'function';
  const prefersStandardStart = isMobileExam || !fullscreenApiSupported;
  const isSubmittedRef = useRef(false);
  const timeLeftRef = useRef(timeLeft);
  const answersRef = useRef(answers);
  const serverOffsetMsRef = useRef(0);
  const lastAutosaveJsonRef = useRef('');
  const localDraftKeyRef = useRef(`kiwi-online-exam-draft:${attemptId || testId || topic}`);
  const integrityWarningCountRef = useRef(0);
  const lastIntegrityEventAtRef = useRef(0);
  const integrityAutoSubmittedRef = useRef(false);
  const hasEnteredFullscreenRef = useRef(false);
  const skipFullscreenRef = useRef(false);
  const blurWarningTimerRef = useRef<number | null>(null);
  timeLeftRef.current = timeLeft;
  answersRef.current = answers;

  useEffect(() => {
    if (serverNow) {
      serverOffsetMsRef.current = new Date(serverNow).getTime() - Date.now();
    }
  }, [serverNow]);

  useEffect(() => {
    localDraftKeyRef.current = `kiwi-online-exam-draft:${attemptId || testId || topic}`;
  }, [attemptId, testId, topic]);

  const readLocalDraft = useCallback((): Record<number, number> | null => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(localDraftKeyRef.current);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { answers?: Record<string, number>; savedAt?: string };
      if (!parsed.answers || typeof parsed.answers !== 'object') return null;
      const normalized: Record<number, number> = {};
      Object.entries(parsed.answers).forEach(([key, value]) => {
        const idx = Number(key);
        const selected = Number(value);
        if (Number.isInteger(idx) && idx >= 0 && Number.isInteger(selected) && selected >= 0) {
          normalized[idx] = selected;
        }
      });
      return normalized;
    } catch {
      return null;
    }
  }, []);

  const writeLocalDraft = useCallback((serverAnswers: Record<number, number | undefined>) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        localDraftKeyRef.current,
        JSON.stringify({
          answers: serverAnswers,
          savedAt: new Date().toISOString(),
          attemptId: attemptId ?? null,
          testId: testId ?? null,
        })
      );
      setConnectionState((prev) => (prev === 'offline' ? 'offline' : 'saved-local'));
    } catch {
      // Local draft is a best-effort safety net.
    }
  }, [attemptId, testId]);

  const clearLocalDraft = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(localDraftKeyRef.current);
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  useEffect(() => {
    const localDraft = readLocalDraft();
    const displayAnswers = mapServerAnswersToDisplay(localDraft || initialAnswers);
    setAnswers(displayAnswers);
    lastAutosaveJsonRef.current = JSON.stringify(mapDisplayAnswersToServer(displayAnswers));
  }, [attemptId, initialAnswers, mapDisplayAnswersToServer, mapServerAnswersToDisplay, readLocalDraft]);

  const getServerRemainingSeconds = useCallback(() => {
    if (!endsAt) return null;
    const correctedNow = Date.now() + serverOffsetMsRef.current;
    return Math.max(0, Math.ceil((new Date(endsAt).getTime() - correctedNow) / 1000));
  }, [endsAt]);

  const saveDraftNow = useCallback(
    async (events: Array<Record<string, unknown>> = []) => {
      if (!attemptId || isSubmittedRef.current) return;
      const snapshot = answersRef.current;
      const serverSnapshot = mapDisplayAnswersToServer(snapshot);
      const json = JSON.stringify(serverSnapshot);
      writeLocalDraft(serverSnapshot);
      if (events.length === 0 && json === lastAutosaveJsonRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('offline');
        return;
      }
      setAutosaveState('saving');
      setConnectionState('syncing');
      try {
        await saveOnlineExamDraft(attemptId, serverSnapshot, questions.length, events);
        lastAutosaveJsonRef.current = json;
        setAutosaveState('saved');
        setConnectionState('online');
        clearLocalDraft();
      } catch (err) {
        console.warn('Online exam autosave failed:', err instanceof Error ? err.message : err);
        setAutosaveState('error');
        setConnectionState(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'saved-local');
      }
    },
    [attemptId, clearLocalDraft, mapDisplayAnswersToServer, questions.length, writeLocalDraft]
  );

  const triggerIntegrityWarning = useCallback(
    (eventType: string, reason: string) => {
      if (!enableIntegrityWarnings || isSubmittedRef.current) return;
      const now = Date.now();
      if (now - lastIntegrityEventAtRef.current < 1000) return;
      lastIntegrityEventAtRef.current = now;

      const nextCount = integrityWarningCountRef.current + 1;
      integrityWarningCountRef.current = nextCount;
      setIntegrityWarningCount(nextCount);
      setIntegrityWarning(nextCount >= INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT ? null : { eventType, reason });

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
    [currentQuestionIndex, enableIntegrityWarnings, saveDraftNow]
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
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof document === 'undefined') return;
    const onFullscreenChange = () => {
      if (skipFullscreenRef.current || fullscreenGateOpen || !hasEnteredFullscreenRef.current || document.fullscreenElement) return;
      triggerIntegrityWarning('fullscreen_exit', 'You exited fullscreen mode.');
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [embedded, enableIntegrityWarnings, fullscreenGateOpen, isSubmitted, triggerIntegrityWarning]);

  useEffect(() => {
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof document === 'undefined') return;

    const blockedEvents: Record<string, string> = {
      contextmenu: 'Right-click is disabled during the exam.',
      copy: 'Copy is disabled during the exam.',
      cut: 'Cut is disabled during the exam.',
      paste: 'Paste is disabled during the exam.',
    };

    const onBlockedEvent = (event: Event) => {
      event.preventDefault();
      triggerIntegrityWarning(event.type, blockedEvents[event.type] || 'This action is disabled during the exam.');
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
      triggerIntegrityWarning('blocked_shortcut', `Keyboard shortcut ${event.key.toUpperCase()} is disabled during the exam.`);
    };

    Object.keys(blockedEvents).forEach((type) => document.addEventListener(type, onBlockedEvent));
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      Object.keys(blockedEvents).forEach((type) => document.removeEventListener(type, onBlockedEvent));
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [embedded, enableIntegrityWarnings, isSubmitted, triggerIntegrityWarning]);

  const finalizeSubmit = useCallback(
    /** `reason: 'timeout'` = timer reached 0 (everyone at once under strict common end). */
    async (auto: boolean, reason: 'manual' | 'timeout' | 'integrity' = auto ? 'timeout' : 'manual') => {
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
                console.warn(`Online exam submit failed (try ${n}), retrying:`, err instanceof Error ? err.message : err),
            }
          );
        } else {
          summary = await submitTestAttempt(testId || '', answersForSubmit, questions.length, elapsed);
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
    [attemptId, testId, answers, clearLocalDraft, mapDisplayAnswersToServer, questions.length, initialSeconds, writeLocalDraft, graceSeconds, endsAt]
  );

  const finalizeRef = useRef(finalizeSubmit);
  finalizeRef.current = finalizeSubmit;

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
  }, [currentQuestionIndex, enableIntegrityWarnings, integrityWarningCount, isSubmitted, saveDraftNow]);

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
      void saveDraftNow([{ type: 'network_reconnected', at: new Date().toISOString(), questionIndex: currentQuestionIndex }]);
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [attemptId, currentQuestionIndex, isSubmitted, mapDisplayAnswersToServer, saveDraftNow, writeLocalDraft]);

  useEffect(() => {
    if (!enableIntegrityWarnings || isSubmitted || embedded || typeof document === 'undefined') return;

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
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [embedded, enableIntegrityWarnings, isSubmitted, triggerIntegrityWarning]);

  useEffect(() => {
    if (!enableIntegrityWarnings || embedded || isSubmitted || typeof window === 'undefined') return;

    const confirmMessage = 'Your online exam is still in progress. Are you sure you want to leave this exam?';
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
    setVisited(prev => {
        const next = new Set(prev);
        next.add(currentQuestionIndex);
        return next;
    });
  }, [currentQuestionIndex]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getStatus = useCallback((index: number): QuestionStatus => {
    const hasAnswer = answers[index] !== undefined;
    const isMarked = marked.has(index);
    if (hasAnswer && isMarked) return 'marked_answered';
    if (hasAnswer) return 'answered';
    if (isMarked) return 'marked';
    if (visited.has(index)) return 'not_answered';
    return 'not_visited';
  }, [answers, visited, marked]);

  const handleOptionSelect = (optIndex: number) => {
    setAnswers(prev => ({ ...prev, [currentQuestionIndex]: optIndex }));
  };

  const handleClearResponse = () => {
    const newAnswers = { ...answers };
    delete newAnswers[currentQuestionIndex];
    setAnswers(newAnswers);
  };

  const handleSaveNext = () => {
    if (currentQuestionIndex < displayQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handleMarkReviewNext = () => {
    setMarked(prev => {
        const next = new Set(prev);
        next.add(currentQuestionIndex);
        return next;
    });
    if (currentQuestionIndex < displayQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handleSubmit = () => {
    void finalizeSubmit(false);
  };

  const calculateScore = () => {
    let score = 0; let correct = 0; let wrong = 0; let attempted = 0;
    displayQuestions.forEach((q, idx) => {
        if (answers[idx] !== undefined) {
            attempted++;
            if (q.correctIndex >= 0 && answers[idx] === q.correctIndex) { score += 4; correct++; } 
            else if (q.correctIndex >= 0) { score -= 1; wrong++; }
        }
    });
    return { score, correct, wrong, attempted };
  };

  const { currentQ, columnA, columnB, isMatching, matchingStem, matchingHeaders, colALabelKind, colBLabelKind } = useMemo(() => {
    const q = displayQuestions[currentQuestionIndex];
    const resolved = resolveMatchingPaperColumns(q);
    const columnA = resolved?.colA ?? q.columnA;
    const columnB = resolved?.colB ?? q.columnB;
    const isMatching = isMatchingQuestionType(q.type) || !!(columnA?.length && columnB?.length);
    return {
      currentQ: q,
      columnA,
      columnB,
      isMatching,
      matchingStem: resolved?.stemForPaper ?? q.text,
      matchingHeaders: resolved
        ? { left: resolved.headerLeft, right: resolved.headerRight }
        : { left: 'Column A', right: 'Column B' },
      colALabelKind: resolved?.colALabelKind ?? 'alpha',
      colBLabelKind: resolved?.colBLabelKind ?? 'numeric',
    };
  }, [currentQuestionIndex, displayQuestions]);

  const stemSlots = resolveStemImageSlotsForDisplay(currentQ);
  const figureLayout = resolveFigureLayout(currentQ);
  const hasChoiceFigures = hasOptionImageUrls(currentQ.optionImageUrls || currentQ.option_image_urls);
  const optionGridClass = hasChoiceFigures
    ? figureGridClassName(resolveFigureGridKind(currentQ.options?.length || 4, figureLayout))
    : `grid grid-cols-1 ${embedded ? 'gap-2' : 'gap-2 sm:gap-2.5'}`;
  const currentSectionLabel = resolveExamSectionLabel(currentQ);
  const questionInstruction =
    isMatchingQuestionType(currentQ.type)
      ? 'Matching Type'
      : currentQ.type === 'reasoning'
        ? 'Assertion Reason'
        : currentQ.type === 'statements'
          ? 'Statement Based'
          : 'Single Correct Option';

  const questionSections = useMemo(() => {
    const sections: Array<{ label: string; start: number; end: number; count: number }> = [];
    displayQuestions.forEach((question, index) => {
      const label = resolveExamSectionLabel(question);
      const last = sections[sections.length - 1];
      if (!last || last.label !== label) {
        sections.push({ label, start: index, end: index, count: 1 });
        return;
      }
      last.end = index;
      last.count += 1;
    });
    return sections;
  }, [displayQuestions]);

  const questionSectionNav = (
    <div className="grid grid-cols-2 gap-1.5 xl:grid-cols-4">
      {questionSections.map((section) => {
        const active = currentQuestionIndex >= section.start && currentQuestionIndex <= section.end;
        return (
          <button
            key={`${section.label}-${section.start}`}
            type="button"
            onClick={() => {
              setCurrentQuestionIndex(section.start);
              setQuestionMapOpen(false);
            }}
            className={`rounded-sm border px-2 py-1 text-left text-[8px] font-bold uppercase tracking-wider transition-colors ${
              active
                ? 'border-blue-950 bg-blue-950 text-white'
                : 'border-slate-300 bg-white text-slate-600 hover:border-blue-700 hover:bg-blue-50'
            }`}
            aria-label={`Go to ${section.label} questions ${section.start + 1} to ${section.end + 1}`}
          >
            <span className="block truncate">{section.label}</span>
            <span className={`block font-mono text-[7px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
              Q{section.start + 1}-{section.end + 1}
            </span>
          </button>
        );
      })}
    </div>
  );

  const questionMapButtons = useMemo(
    () => (
      <div className="space-y-3">
        {questionSections.map((section) => (
          <section key={`${section.label}-${section.start}`} aria-label={`${section.label} question palette`}>
            <div className="mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
              <span className="text-[8px] font-black uppercase tracking-[0.18em] text-blue-950">{section.label}</span>
              <span className="font-mono text-[7px] font-semibold text-slate-400">
                Q{section.start + 1}-{section.end + 1}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5 min-[380px]:grid-cols-7 lg:grid-cols-5 lg:gap-2">
        {displayQuestions.slice(section.start, section.end + 1).map((_, localIdx) => {
          const idx = section.start + localIdx;
          const status = getStatus(idx);
          let btnClass = 'border border-slate-300 bg-white text-slate-500 hover:border-blue-400';
          let shapeClass = 'rounded-sm';
          if (status === 'not_answered') btnClass = 'border border-red-300 bg-red-50 text-red-700';
          else if (status === 'answered') btnClass = 'border border-emerald-700 bg-emerald-600 text-white';
          else if (status === 'marked') {
            btnClass = 'border border-violet-400 bg-violet-100 text-violet-800 rounded-full';
            shapeClass = 'rounded-full';
          } else if (status === 'marked_answered') {
            btnClass = 'border border-violet-800 bg-violet-700 text-white';
            shapeClass = 'rounded-full';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setCurrentQuestionIndex(idx);
                setQuestionMapOpen(false);
              }}
              className={`relative flex h-8 w-8 items-center justify-center text-[10px] font-bold transition-all duration-200 sm:h-9 sm:w-9 sm:text-[11px] ${shapeClass} ${btnClass} ${currentQuestionIndex === idx ? 'z-10 ring-2 ring-blue-900 ring-offset-1' : ''}`}
            >
              {idx + 1}
              {status === 'marked_answered' && (
                <div className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 translate-x-0.5 -translate-y-0.5 rounded-full border border-violet-700 bg-emerald-400" />
              )}
            </button>
          );
        })}
            </div>
          </section>
        ))}
      </div>
    ),
    [displayQuestions, questionSections, currentQuestionIndex, getStatus]
  );

  const questionMapLegend = (
    <div className="grid grid-cols-2 gap-1.5 text-[8px] font-semibold uppercase tracking-wider text-slate-600 sm:text-[8.5px]">
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-sm border border-slate-300 bg-white" />
        Not Visited
      </div>
      <div className="flex items-center gap-2">
        <div className="flex h-3 w-3 shrink-0 items-center justify-center rounded-sm border border-red-300 bg-red-50 text-[8px] text-red-600">
          !
        </div>
        Not Ans
      </div>
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-sm bg-emerald-600" />
        Answered
      </div>
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 shrink-0 rounded-full bg-violet-600" />
        Marked
      </div>
    </div>
  );

  if (isSavingResult && !isSubmitted) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 font-sans ${
          embedded ? 'absolute inset-0 z-20 rounded-xl bg-white/95' : 'fixed inset-0 z-[100] bg-slate-50'
        }`}
      >
        <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-900 rounded-full animate-spin mb-4" />
        <p className="text-sm font-black text-slate-600 uppercase tracking-widest">Saving your result…</p>
      </div>
    );
  }

  if (isSubmitted) {
      const fromServer = serverSummary;
      const local = calculateScore();
      const score = fromServer ? fromServer.score : local.score;
      const correct = fromServer ? fromServer.correct_count : local.correct;
      const wrong = fromServer ? fromServer.wrong_count : local.wrong;
      const attempted = fromServer ? fromServer.attempted_count : local.attempted;
      const maxMarks = fromServer ? fromServer.max_score : displayQuestions.length * 4;
      const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
      return (
        <div
          className={`flex flex-col items-center justify-center p-4 font-sans overflow-y-auto ${
            embedded
              ? 'relative w-full max-w-md mx-auto min-h-[200px]'
              : 'fixed inset-0 z-[100] bg-slate-50'
          }`}
        >
           <div
             className={`bg-white w-full overflow-hidden animate-fade-in border border-zinc-200/80 ${
               embedded ? 'rounded-xl shadow-sm' : 'max-w-4xl rounded-md shadow-xl border-slate-200'
             }`}
           >
              <div
                className={`bg-blue-950 text-white flex justify-between items-center relative overflow-hidden ${
                  embedded ? 'p-4' : 'p-8'
                }`}
              >
                  <div className="relative z-10">
                      <h1 className={`font-black uppercase tracking-tight ${embedded ? 'text-lg' : 'text-3xl'}`}>Exam Scorecard</h1>
                      <p className={`text-blue-100 font-medium mt-1 ${embedded ? 'text-xs' : 'text-sm'}`}>{topic}</p>
                      {testId && fromServer && (
                        <p className="text-[9px] font-bold text-blue-100/90 mt-2 uppercase tracking-widest">Saved to your record</p>
                      )}
                  </div>
                  <div className="relative z-10 text-right">
                      <p className={`font-black ${embedded ? 'text-2xl' : 'text-4xl'}`}>
                        {score}{' '}
                        <span className={`font-medium text-blue-100 ${embedded ? 'text-sm' : 'text-xl'}`}>/ {maxMarks}</span>
                      </p>
                      <p className="text-[10px] uppercase font-bold text-blue-100 tracking-[0.2em]">Total Marks</p>
                  </div>
              </div>
              <div className={embedded ? 'p-4' : 'p-8'}>
                  <div className={`grid grid-cols-2 md:grid-cols-4 ${embedded ? 'gap-2 mb-4' : 'gap-6 mb-10'}`}>
                      <div className={`bg-slate-50 rounded-xl border border-slate-100 text-center ${embedded ? 'p-3' : 'p-5 rounded-2xl'}`}>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Attempted</p>
                          <p className={`font-black text-slate-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>{attempted}</p>
                      </div>
                      <div className={`bg-emerald-50 border border-emerald-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}>
                          <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Correct</p>
                          <p className={`font-black text-emerald-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>{correct}</p>
                      </div>
                      <div className={`bg-rose-50 border border-rose-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}>
                          <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-1">Wrong</p>
                          <p className={`font-black text-rose-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>{wrong}</p>
                      </div>
                      <div className={`bg-blue-50 border border-blue-100 text-center ${embedded ? 'p-3 rounded-xl' : 'p-5 rounded-2xl'}`}>
                          <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Accuracy</p>
                          <p className={`font-black text-blue-700 ${embedded ? 'text-xl' : 'text-3xl'}`}>{accuracy}%</p>
                      </div>
                  </div>
                  {fromServer && fromServer.unanswered_count > 0 && (
                    <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Unanswered: {fromServer.unanswered_count}
                    </p>
                  )}
              </div>
              <div className={`bg-slate-50 border-t border-slate-200 flex justify-center ${embedded ? 'p-3' : 'p-6'}`}>
                  <button
                    onClick={onExit}
                    className={`bg-blue-950 text-white rounded-lg font-black uppercase tracking-[0.2em] hover:bg-blue-900 transition-colors shadow-lg shadow-slate-900/10 text-xs ${
                      embedded ? 'px-6 py-2.5' : 'px-8 py-4 rounded-sm'
                    }`}
                  >
                    {exitButtonLabel}
                  </button>
              </div>
           </div>
        </div>
      );
  }

  return (
    <div
      className={
        embedded
          ? 'relative z-10 mx-auto flex w-full max-w-2xl max-h-[min(72vh,640px)] min-h-[280px] flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white font-sans shadow-sm'
          : `fixed inset-0 z-[120] flex flex-col overflow-hidden bg-slate-100 font-sans ${
              enableIntegrityWarnings ? 'select-none' : ''
            }`
      }
      style={embedded ? undefined : { paddingTop: 'env(safe-area-inset-top)' }}
    >
        <header
          className={`z-20 flex shrink-0 items-center justify-between border-b px-3 shadow-sm ${
            embedded ? 'h-11 gap-2 border-zinc-200/80 bg-white' : 'h-12 border-blue-950 bg-blue-950 text-white sm:h-14 sm:px-4 lg:px-5'
          }`}
        >
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                {!embedded && (
                  <>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/30 bg-white text-blue-950 sm:h-9 sm:w-9">
                      <SchoolIcon size={19} aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <h1 className="truncate text-[10px] font-bold uppercase leading-none tracking-[0.18em] text-white sm:text-xs">
                        NEET Online Examination Console
                      </h1>
                      <span className="hidden text-[8px] font-semibold uppercase tracking-widest text-blue-100 sm:block">
                        National Test Practice Mode
                      </span>
                    </div>
                  </>
                )}
                {embedded && (
                  <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-zinc-600">Practice</span>
                )}
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                <div
                    className={
                      embedded
                        ? `flex items-center gap-1 rounded-lg border px-2 py-1 font-mono font-bold ${
                            timeLeft < 300
                              ? 'animate-pulse border-rose-200 bg-rose-50 text-rose-600 text-[11px]'
                              : 'border-zinc-200 bg-zinc-50 text-zinc-800 text-[11px]'
                          }`
                        : `flex items-center gap-1.5 border px-2.5 py-1 sm:gap-2 sm:px-3 ${
                            timeLeft < 300
                              ? 'animate-pulse border-red-200 bg-red-50 text-red-700'
                              : 'border-white/30 bg-white text-blue-950 shadow-sm'
                          }`
                    }
                >
                    {!embedded && <ClockIcon size={15} aria-hidden />}
                    {!embedded && <span className="hidden text-[8px] font-bold uppercase tracking-widest text-blue-800 sm:inline">Time Left</span>}
                    <span className={embedded ? '' : 'font-mono text-xs font-black leading-none sm:text-sm'}>{formatTime(timeLeft)}</span>
                </div>
                {attemptId && autosaveState !== 'idle' && (
                  <span
                    className={`inline text-[8px] font-bold uppercase tracking-widest sm:text-[9px] ${
                      autosaveState === 'error' ? 'text-rose-500' : autosaveState === 'saving' ? 'text-amber-500' : 'text-emerald-600'
                    }`}
                  >
                    {autosaveState === 'saving' ? 'Saving…' : autosaveState === 'error' ? 'Save issue' : 'Saved'}
                  </span>
                )}
                {!embedded && attemptId && (
                  <span
                    className={`inline rounded-sm border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest sm:px-2 sm:py-1 sm:text-[8px] ${
                      connectionState === 'offline'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : connectionState === 'syncing'
                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                          : connectionState === 'saved-local'
                            ? 'border-slate-200 bg-slate-50 text-slate-600'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {connectionState === 'offline'
                      ? 'Offline · Local save'
                      : connectionState === 'syncing'
                        ? 'Syncing'
                        : connectionState === 'saved-local'
                          ? 'Saved locally'
                          : 'Online'}
                  </span>
                )}
                {!embedded && enableIntegrityWarnings && integrityWarningCount > 0 && (
                  <span className="hidden rounded-sm border border-amber-300 bg-amber-50 px-2 py-1 text-[8px] font-bold uppercase tracking-widest text-amber-800 sm:inline">
                    Warnings {Math.min(integrityWarningCount, INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT)}/
                    {INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT}
                  </span>
                )}
                {!embedded && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-white/30 bg-blue-900 text-white">
                    <UserIcon size={17} aria-hidden />
                  </div>
                )}
            </div>
        </header>
        <div className={`w-full shrink-0 ${embedded ? 'h-0.5 bg-zinc-100' : 'h-1 bg-slate-300'}`}>
            <div
                className={`h-full transition-all duration-500 ease-out ${
                  embedded
                    ? 'bg-blue-700'
                    : 'bg-blue-800'
                }`}
                style={{ width: `${((currentQuestionIndex + 1) / displayQuestions.length) * 100}%` }}
            />
        </div>
        {embedded && (
          <div className="shrink-0 overflow-x-auto border-b border-zinc-100 bg-zinc-50/90 px-2 py-1.5">
            <div className="mx-auto flex w-max max-w-full gap-1">
              {displayQuestions.map((_, idx) => {
                const status = getStatus(idx);
                const on = currentQuestionIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`h-7 min-w-[1.75rem] rounded-md px-1.5 text-[10px] font-bold transition-colors ${
                      on
                        ? 'bg-blue-900 text-white'
                        : status === 'answered'
                          ? 'bg-emerald-100 text-emerald-800'
                          : status === 'marked' || status === 'marked_answered'
                            ? 'bg-violet-100 text-violet-800'
                            : 'bg-white text-zinc-500 ring-1 ring-zinc-200'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="flex min-h-0 flex-1 overflow-hidden">
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <div
                  className={`flex shrink-0 items-end justify-between gap-2 px-3 pb-2 pt-2 ${embedded ? 'px-3 pt-2 pb-1' : 'border-b border-slate-200 bg-white sm:px-4 lg:px-5 lg:pt-3'}`}
                >
                    <div className="flex min-w-0 flex-col gap-1">
                      {!embedded && (
                        <span className="text-[8.5px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Section: {currentSectionLabel} · {questionInstruction}
                        </span>
                      )}
                      <div className="flex min-w-0 items-baseline gap-2 sm:gap-3">
                        <span
                          className={`font-black text-zinc-900 ${embedded ? 'text-lg' : 'text-lg text-blue-950 sm:text-xl lg:text-2xl'}`}
                        >
                          Question No. {currentQuestionIndex + 1}
                        </span>
                        <span className={`font-bold text-zinc-400 ${embedded ? 'text-xs' : 'text-xs text-slate-400 sm:text-sm'}`}>
                          / {displayQuestions.length}
                        </span>
                      </div>
                    </div>
                    {!embedded && (
                      <button
                          type="button"
                          onClick={() => setQuestionMapOpen(true)}
                          className="flex items-center gap-1.5 rounded-sm border border-blue-900 bg-white px-2.5 py-1.5 text-[8.5px] font-black uppercase tracking-widest text-blue-900 shadow-sm transition-all hover:bg-blue-50 lg:hidden"
                      >
                          <MapIcon size={18} aria-hidden />
                          Map
                      </button>
                    )}
                </div>
                <div
                  className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar ${
                    embedded ? 'px-3 pb-3' : 'px-3 pb-3 sm:px-4 sm:pb-4 lg:px-5 lg:pb-5'
                  }`}
                >
                    <div className={`mx-auto w-full min-w-0 max-w-4xl ${embedded ? 'mt-1' : 'mt-2'}`}>
                        <div
                          className={`relative w-full max-w-full min-w-0 ${
                            embedded
                              ? 'rounded-lg border border-zinc-200 bg-white p-3 shadow-sm'
                              : 'overflow-hidden rounded-md border border-slate-300 bg-white p-3 shadow-sm sm:p-4 lg:p-5'
                          }`}
                        >
                            <div
                              className={`overflow-x-auto max-w-full [overflow-wrap:anywhere] ${
                                embedded ? 'mb-4 text-sm font-medium leading-relaxed text-zinc-800' : 'relative z-10 mb-4 border-b border-slate-200 pb-3 text-sm font-semibold leading-relaxed text-slate-900 sm:text-base'
                              }`}
                            >
                                {renderWithSmiles(parseQ(isMatching ? matchingStem : currentQ.text), embedded ? 100 : 140)}
                            </div>

                            {stemSlots.length ? (
                              <div className={embedded ? 'mb-4 rounded-lg border border-zinc-100 bg-zinc-50 p-2' : 'mb-6 rounded-sm border border-slate-200 bg-slate-50 p-3'}>
                                <QuestionFigureGrid
                                  slots={stemSlots}
                                  layout={figureLayout}
                                  variant="cbt"
                                  maxHeightClass={embedded ? 'max-h-52 w-full object-contain' : 'max-h-80 w-full object-contain'}
                                />
                              </div>
                            ) : null}
                            
                            {isMatching && columnA && columnB && columnA.length > 0 && (
                                <div className="mb-5 overflow-x-auto sm:mb-6">
                                    <table className="match-exam-table w-full min-w-[280px] border-collapse text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-400">
                                                <th className="w-1/2 py-1 pr-4 text-left text-[11px] font-semibold text-slate-600">{matchingHeaders.left}</th>
                                                <th className="w-1/2 py-1 pl-1 text-left text-[11px] font-semibold text-slate-600">{matchingHeaders.right}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {Array.from({ length: Math.max(columnA.length, columnB.length) }).map((_, index) => (
                                                <tr key={index} className="border-b border-slate-200 last:border-slate-400">
                                                    <td className="py-1.5 pr-4 align-top">
                                                        {columnA![index] && (
                                                            <div className="flex items-start gap-3">
                                                                {!matchingCellHasLeadingLabel(columnA![index]) && (
                                                                  <span className="shrink-0 font-semibold text-slate-500">({matchingColARowLabel(index, colALabelKind)})</span>
                                                                )}
                                                                <span>{renderWithSmiles(parseQ(columnA![index]), 90)}</span>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-1.5 pl-1 align-top">
                                                        {columnB![index] && (
                                                            <div className="flex items-start gap-3">
                                                                {!matchingCellHasLeadingLabel(columnB![index]) && (
                                                                  <span className="shrink-0 font-semibold text-slate-500">({matchingColBRowLabel(index, colBLabelKind)})</span>
                                                                )}
                                                                <span>{renderWithSmiles(parseQ(columnB![index]), 90)}</span>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className={optionGridClass}>
                                {currentQ.options.map((opt, idx) => {
                                    const isSelected = answers[currentQuestionIndex] === idx;
                                    const optionImgs = optionImageUrlsAt(currentQ.optionImageUrls || currentQ.option_image_urls, idx);
                                    return (
                                        <label
                                            key={idx}
                                            className={`group relative flex cursor-pointer items-center overflow-hidden border transition-all duration-200 ${
                                              embedded
                                                ? `gap-2 rounded-md border p-2 ${
                                                    isSelected
                                                      ? 'border-blue-900 bg-blue-50 text-zinc-900 ring-1 ring-blue-900'
                                                      : 'border-zinc-200 bg-zinc-50/80 text-zinc-700 hover:border-zinc-300'
                                                  }`
                                                : `gap-2.5 rounded-sm border p-2.5 sm:gap-3 sm:p-3 ${
                                                    isSelected
                                                      ? 'border-blue-900 bg-blue-50 text-slate-950 shadow-sm'
                                                      : 'border-slate-300 bg-white text-slate-700 hover:border-blue-500 hover:bg-blue-50/30'
                                                  }`
                                            }`}
                                        >
                                            <div
                                                className={`flex shrink-0 items-center justify-center rounded-md border font-bold ${
                                                  embedded
                                                    ? `h-7 w-7 text-[11px] ${
                                                        isSelected ? 'border-blue-900 bg-blue-900 text-white' : 'border-zinc-200 bg-white text-zinc-500'
                                                      }`
                                                    : `h-8 w-8 border text-xs sm:h-9 sm:w-9 sm:text-sm ${
                                                        isSelected
                                                          ? 'border-blue-900 bg-blue-900 text-white'
                                                          : 'border-slate-300 bg-slate-50 text-slate-600 group-hover:border-blue-600 group-hover:bg-white'
                                                      }`
                                                }`}
                                            >
                                                {alpha(idx)}
                                            </div>
                                            <input type="radio" name={`q-${currentQuestionIndex}`} checked={isSelected} onChange={() => handleOptionSelect(idx)} className="hidden" />
                                            <div
                                              className={`min-w-0 flex-1 overflow-x-auto leading-[1.25] ${
                                                embedded ? 'text-xs font-medium' : 'text-[13px] font-semibold sm:text-sm'
                                              }`}
                                            >
                                              {opt?.trim() ? renderWithSmiles(parseQ(opt), embedded ? 72 : 100) : null}
                                              {optionImgs.map((optionImg) => (
                                                <img
                                                  key={optionImg}
                                                  src={optionImg}
                                                  alt=""
                                                  className={`mt-2 max-h-48 w-full rounded-lg bg-white object-contain ${
                                                    isSelected && !embedded ? 'p-2' : 'border border-zinc-100 p-1'
                                                  }`}
                                                />
                                              ))}
                                            </div>
                                            {isSelected && !embedded && (
                                                <div className="animate-fade-in rounded-full bg-blue-900 p-1.5">
                                                    <CheckIcon size={18} className="block text-lg text-white sm:text-xl" aria-hidden />
                                                </div>
                                            )}
                                            {isSelected && embedded && (
                                              <CheckIcon size={18} className="shrink-0 text-blue-900" aria-hidden />
                                            )}
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
                <div
                  className={`z-10 shrink-0 border-t px-3 py-2 ${
                    embedded
                      ? 'border-zinc-200 bg-zinc-50/90 py-2'
                      : 'border-slate-300 bg-white sm:px-4 lg:px-5'
                  }`}
                >
                    <div className="mx-auto flex w-full max-w-full min-w-0 flex-col gap-2 lg:max-w-none lg:flex-row lg:items-center lg:justify-between lg:gap-3">
                        <div className={`flex flex-wrap ${embedded ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}>
                            <button
                                type="button"
                                onClick={handleMarkReviewNext}
                                className={`flex flex-1 items-center justify-center gap-1 rounded-lg border border-violet-300 bg-white font-semibold uppercase tracking-wide text-violet-800 shadow-sm transition-all hover:bg-violet-50 sm:flex-none ${
                                  embedded ? 'px-2 py-1.5 text-[9px]' : 'rounded-sm px-3 py-2 text-[8.5px] font-black tracking-widest sm:px-4 sm:py-2.5 sm:text-[9px]'
                                }`}
                            >
                                <BookmarkIcon size={16} className="text-base text-violet-700 sm:text-lg" aria-hidden />
                                <span className="max-[360px]:sr-only">Mark for Review</span>
                                <span className="hidden max-[360px]:inline">Mark</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleClearResponse}
                                className={`border border-slate-200 bg-white text-slate-600 transition-all hover:bg-slate-50 ${
                                  embedded ? 'rounded-lg px-3 py-1.5 text-[9px] font-semibold uppercase' : 'rounded-sm px-4 py-2 text-[8.5px] font-black uppercase tracking-widest sm:px-5 sm:py-2.5 sm:text-[9px]'
                                }`}
                            >
                                Clear
                            </button>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3 lg:contents">
                            <button
                                type="button"
                                onClick={handleSaveNext}
                                className={`group flex w-full items-center justify-center gap-2 bg-blue-950 text-white transition-all hover:bg-blue-900 active:scale-95 sm:order-none sm:w-auto lg:ml-auto ${
                                  embedded
                                    ? 'rounded-lg px-4 py-2 text-[10px] font-semibold uppercase tracking-wide'
                                    : 'rounded-sm px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.15em] shadow-sm sm:px-6 sm:py-3 sm:text-[10px] sm:tracking-[0.18em]'
                                }`}
                            >
                                Save & Next{' '}
                                <ArrowRightIcon size={18} className="transition-transform group-hover:translate-x-1" aria-hidden />
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                className={`order-2 flex w-full items-center justify-center gap-2 bg-emerald-700 text-white transition-all hover:bg-emerald-800 active:scale-95 ${
                                  embedded ? '' : 'lg:hidden'
                                } ${
                                  embedded ? 'rounded-lg py-2 text-[10px] font-semibold uppercase' : 'rounded-sm py-2.5 text-[9px] font-black uppercase tracking-[0.15em] shadow-sm'
                                }`}
                            >
                                <CheckCheckIcon size={16} className="text-base" aria-hidden />
                                Submit Test
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <aside
              className={
                embedded
                  ? 'hidden'
                  : 'hidden min-h-0 w-64 shrink-0 flex-col border-l border-slate-300 bg-slate-50 lg:flex xl:w-72'
              }
            >
                <div className="border-b border-slate-300 bg-white p-3 lg:p-4">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">Candidate Console</p>
                    <h3 className="mb-2 mt-1 text-xs font-black uppercase tracking-widest text-blue-950">Question Palette</h3>
                    <div className="mb-2">{questionSectionNav}</div>
                    {questionMapLegend}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-3 custom-scrollbar lg:p-4">{questionMapButtons}</div>
                <div className="border-t border-slate-300 bg-white p-3 lg:p-4">
                    <button
                        type="button"
                        onClick={handleSubmit}
                        className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-700 py-3 text-[9px] font-black uppercase tracking-[0.18em] text-white shadow-sm transition-all hover:bg-emerald-800 active:scale-95"
                    >
                        <CheckCheckIcon size={18} className="text-lg" aria-hidden />
                        Submit Test
                    </button>
                </div>
            </aside>
        </div>

        {!embedded && !isLgExamLayout && questionMapOpen && (
            <>
                <button
                    type="button"
                    aria-label="Close question map"
                    className="fixed inset-0 z-[125] animate-fade-in bg-slate-900/50"
                    onClick={() => setQuestionMapOpen(false)}
                />
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="exam-map-title"
                    className="animate-slide-up fixed inset-x-0 bottom-0 z-[130] flex max-h-[85vh] flex-col rounded-t-md border border-slate-300 border-b-0 bg-white shadow-[0_-12px_48px_rgba(0,0,0,0.15)]"
                    style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
                >
                    <div className="flex justify-center pt-2 pb-1" aria-hidden>
                        <div className="h-1 w-10 rounded-full bg-slate-300" />
                    </div>
                    <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2">
                        <span id="exam-map-title" className="text-xs font-black uppercase tracking-widest text-blue-950">
                            Question Palette
                        </span>
                        <button
                            type="button"
                            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                            onClick={() => setQuestionMapOpen(false)}
                            aria-label="Close"
                        >
                            <XIcon size={22} aria-hidden />
                        </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                        <div className="mb-3">{questionSectionNav}</div>
                        <div className="mb-4">{questionMapLegend}</div>
                        {questionMapButtons}
                    </div>
                    <div className="shrink-0 border-t border-slate-200 px-4 pt-3">
                        <button
                            type="button"
                            onClick={handleSubmit}
                            className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-700 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-white shadow-sm active:scale-[0.99]"
                        >
                            <CheckCheckIcon size={18} className="text-lg" aria-hidden />
                            Submit Test
                        </button>
                    </div>
                </div>
            </>
        )}

        {!embedded && enableIntegrityWarnings && fullscreenGateOpen && !isSubmitted && (
          <div className="fixed inset-0 z-[145] flex items-center justify-center bg-slate-950/70 px-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="fullscreen-gate-title"
              className="w-full max-w-2xl rounded-sm border border-blue-200 bg-white shadow-2xl"
            >
              <div className="border-b border-blue-100 bg-blue-950 px-4 py-3 text-white">
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-blue-100">Secure Exam Mode</p>
                <h2 id="fullscreen-gate-title" className="mt-1 text-base font-bold">Online exam instructions</h2>
              </div>
              <div className="space-y-4 px-4 py-4 text-sm text-slate-700">
                <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                  <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="font-bold uppercase tracking-wider text-slate-900">Questions</p>
                    <p>{displayQuestions.length}</p>
                  </div>
                  <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="font-bold uppercase tracking-wider text-slate-900">Timer</p>
                    <p>{formatTime(initialSeconds)}</p>
                  </div>
                  <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="font-bold uppercase tracking-wider text-slate-900">Warning Limit</p>
                    <p>{INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT} warnings</p>
                  </div>
                </div>
                <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed">
                  <li>{prefersStandardStart ? 'Stay on this exam screen until you submit.' : 'Keep this exam in fullscreen until you submit.'}</li>
                  <li>Do not switch tabs, minimize the browser, use another window, or leave the exam screen.</li>
                  <li>Copy, paste, right-click, print/save shortcuts, and developer shortcuts are disabled.</li>
                  <li>Your answers are saved locally first and synced automatically when the internet reconnects.</li>
                  <li>The exam auto-submits after {INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT} integrity warnings.</li>
                </ul>
                <label className="flex items-start gap-2 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasAcceptedExamRules}
                    onChange={(event) => setHasAcceptedExamRules(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I have read the instructions and agree to follow the online exam rules.</span>
                </label>
              </div>
              <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
                <button
                  type="button"
                  onClick={enterFullscreenAndStart}
                  disabled={!hasAcceptedExamRules}
                  className="rounded-sm bg-blue-950 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {prefersStandardStart ? 'Start exam' : 'I Agree · Enter Fullscreen'}
                </button>
              </div>
            </div>
          </div>
        )}

        {!embedded && enableIntegrityWarnings && integrityWarning && !isSubmitted && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/55 px-4">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="exam-integrity-warning-title"
              className="w-full max-w-md rounded-sm border border-amber-300 bg-white shadow-2xl"
            >
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-amber-700">Exam Integrity Warning</p>
                <h2 id="exam-integrity-warning-title" className="mt-1 text-base font-bold text-slate-950">
                  Do not leave the exam window
                </h2>
              </div>
              <div className="space-y-3 px-4 py-4 text-sm text-slate-700">
                <p>{integrityWarning.reason}</p>
                <p className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                  Warning count:{' '}
                  <span className="font-bold text-slate-950">
                    {integrityWarningCount}/{INTEGRITY_WARNING_AUTO_SUBMIT_LIMIT}
                  </span>
                  . On the third warning, the exam will be auto-submitted.
                </p>
                <p className="text-xs text-slate-500">
                  Please keep this exam tab open and visible until you submit the test.
                </p>
              </div>
              <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setIntegrityWarning(null)}
                  className="rounded-sm bg-blue-950 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-blue-900"
                >
                  I Understand
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};

export default InteractiveQuizSession;
