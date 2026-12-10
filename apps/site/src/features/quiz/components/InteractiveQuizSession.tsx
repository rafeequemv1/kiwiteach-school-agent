import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import type { SubmitAttemptResult } from '../services/studentTestService';
import type { Question } from '../types';
import { ExamActionBar } from './exam/ExamActionBar';
import { ExamHeader } from './exam/ExamHeader';
import { ExamFullscreenGate, ExamIntegrityWarningDialog } from './exam/ExamIntegrityDialogs';
import { ExamQuestionCard } from './exam/ExamQuestionCard';
import {
  ExamInlineQuestionStrip,
  ExamPaletteAside,
  ExamPaletteSheet,
  useExamPaletteParts,
} from './exam/ExamQuestionPalette';
import { ExamSavingScreen, ExamScorecard } from './exam/ExamResultScreen';
import type { QuestionStatus } from './exam/examSessionUtils';
import { useExamDraftSync } from './exam/useExamDraftSync';
import { useExamIntegrity } from './exam/useExamIntegrity';
import { useExamLifecycle } from './exam/useExamLifecycle';
import { useExamQuestionOrder } from './exam/useExamQuestionOrder';
import { useExamSubmit } from './exam/useExamSubmit';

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
  const initialSeconds = Math.max(60, examDurationSeconds ?? questions.length * 60);
  const shouldShuffleExam = enableIntegrityWarnings && !embedded;
  const examShuffleSeed = attemptId || testId || `${topic}:${questions.length}`;
  const { displayQuestions, mapDisplayAnswersToServer, mapServerAnswersToDisplay } =
    useExamQuestionOrder({
      questions,
      embedded,
      enableIntegrityWarnings,
      examShuffleSeed,
      shouldShuffleExam,
    });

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
  const [integrityWarning, setIntegrityWarning] = useState<{
    reason: string;
    eventType: string;
  } | null>(null);
  const [fullscreenGateOpen, setFullscreenGateOpen] = useState(
    () => enableIntegrityWarnings && !embedded,
  );
  const [hasAcceptedExamRules, setHasAcceptedExamRules] = useState(false);
  const [connectionState, setConnectionState] = useState<
    'online' | 'offline' | 'syncing' | 'saved-local'
  >(() => (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'));
  const [isLgExamLayout, setIsLgExamLayout] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true,
  );
  const [isMobileExam, setIsMobileExam] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false,
  );
  const fullscreenApiSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement.requestFullscreen === 'function';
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

  const { writeLocalDraft, clearLocalDraft, getServerRemainingSeconds, saveDraftNow } =
    useExamDraftSync({
      questions,
      attemptId,
      testId,
      topic,
      serverNow,
      endsAt,
      initialAnswers,
      mapDisplayAnswersToServer,
      mapServerAnswersToDisplay,
      setAnswers,
      setAutosaveState,
      setConnectionState,
      isSubmittedRef,
      answersRef,
      serverOffsetMsRef,
      lastAutosaveJsonRef,
      localDraftKeyRef,
    });

  const { triggerIntegrityWarning, enterFullscreenAndStart } = useExamIntegrity({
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
  });

  const { finalizeSubmit, finalizeRef } = useExamSubmit({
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
  });

  useExamLifecycle({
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
  });

  const getStatus = useCallback(
    (index: number): QuestionStatus => {
      const hasAnswer = answers[index] !== undefined;
      const isMarked = marked.has(index);
      if (hasAnswer && isMarked) return 'marked_answered';
      if (hasAnswer) return 'answered';
      if (isMarked) return 'marked';
      if (visited.has(index)) return 'not_answered';
      return 'not_visited';
    },
    [answers, visited, marked],
  );

  const handleOptionSelect = (optIndex: number) => {
    setAnswers((prev) => ({ ...prev, [currentQuestionIndex]: optIndex }));
  };

  const handleClearResponse = () => {
    const newAnswers = { ...answers };
    delete newAnswers[currentQuestionIndex];
    setAnswers(newAnswers);
  };

  const handleSaveNext = () => {
    if (currentQuestionIndex < displayQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handleMarkReviewNext = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      next.add(currentQuestionIndex);
      return next;
    });
    if (currentQuestionIndex < displayQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handleSubmit = () => {
    void finalizeSubmit(false);
  };

  const calculateScore = () => {
    let score = 0;
    let correct = 0;
    let wrong = 0;
    let attempted = 0;
    displayQuestions.forEach((q, idx) => {
      if (answers[idx] !== undefined) {
        attempted++;
        if (q.correctIndex >= 0 && answers[idx] === q.correctIndex) {
          score += 4;
          correct++;
        } else if (q.correctIndex >= 0) {
          score -= 1;
          wrong++;
        }
      }
    });
    return { score, correct, wrong, attempted };
  };

  const paletteParts = useExamPaletteParts({
    displayQuestions,
    currentQuestionIndex,
    getStatus,
    setCurrentQuestionIndex,
    setQuestionMapOpen,
  });

  if (isSavingResult && !isSubmitted) {
    return <ExamSavingScreen embedded={embedded} />;
  }

  if (isSubmitted) {
    return (
      <ExamScorecard
        embedded={embedded}
        topic={topic}
        testId={testId}
        serverSummary={serverSummary}
        local={calculateScore()}
        questionCount={displayQuestions.length}
        onExit={onExit}
        exitButtonLabel={exitButtonLabel}
      />
    );
  }

  return (
    <div
      className={
        embedded
          ? 'relative z-10 mx-auto flex w-full max-w-2xl max-h-[min(72vh,640px)] min-h-[280px] flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white font-sans shadow-xs'
          : `fixed inset-0 z-120 flex flex-col overflow-hidden bg-slate-100 font-sans ${
              enableIntegrityWarnings ? 'select-none' : ''
            }`
      }
      style={embedded ? undefined : { paddingTop: 'env(safe-area-inset-top)' }}
    >
      <ExamHeader
        embedded={embedded}
        enableIntegrityWarnings={enableIntegrityWarnings}
        attemptId={attemptId}
        timeLeft={timeLeft}
        autosaveState={autosaveState}
        connectionState={connectionState}
        integrityWarningCount={integrityWarningCount}
        currentQuestionIndex={currentQuestionIndex}
        displayQuestions={displayQuestions}
      />
      <ExamInlineQuestionStrip
        embedded={embedded}
        displayQuestions={displayQuestions}
        currentQuestionIndex={currentQuestionIndex}
        getStatus={getStatus}
        setCurrentQuestionIndex={setCurrentQuestionIndex}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <ExamQuestionCard
            embedded={embedded}
            displayQuestions={displayQuestions}
            currentQuestionIndex={currentQuestionIndex}
            answers={answers}
            handleOptionSelect={handleOptionSelect}
            setQuestionMapOpen={setQuestionMapOpen}
          />
          <ExamActionBar
            embedded={embedded}
            handleMarkReviewNext={handleMarkReviewNext}
            handleClearResponse={handleClearResponse}
            handleSaveNext={handleSaveNext}
            handleSubmit={handleSubmit}
          />
        </div>
        <ExamPaletteAside embedded={embedded} parts={paletteParts} handleSubmit={handleSubmit} />
      </div>

      <ExamPaletteSheet
        embedded={embedded}
        isLgExamLayout={isLgExamLayout}
        questionMapOpen={questionMapOpen}
        setQuestionMapOpen={setQuestionMapOpen}
        parts={paletteParts}
        handleSubmit={handleSubmit}
      />

      <ExamFullscreenGate
        embedded={embedded}
        enableIntegrityWarnings={enableIntegrityWarnings}
        fullscreenGateOpen={fullscreenGateOpen}
        isSubmitted={isSubmitted}
        questionCount={displayQuestions.length}
        initialSeconds={initialSeconds}
        prefersStandardStart={prefersStandardStart}
        hasAcceptedExamRules={hasAcceptedExamRules}
        setHasAcceptedExamRules={setHasAcceptedExamRules}
        enterFullscreenAndStart={enterFullscreenAndStart}
      />

      <ExamIntegrityWarningDialog
        embedded={embedded}
        enableIntegrityWarnings={enableIntegrityWarnings}
        integrityWarning={integrityWarning}
        integrityWarningCount={integrityWarningCount}
        isSubmitted={isSubmitted}
        setIntegrityWarning={setIntegrityWarning}
      />
    </div>
  );
};

export default InteractiveQuizSession;
