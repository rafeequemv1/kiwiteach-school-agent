import type { PaperAnswer } from '@kiwiteach/questions/scoring';
import type React from 'react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SubmitAttemptResult } from '../services/studentTestService';
import type { Question } from '../types';
import { ExamActionBar } from './exam/ExamActionBar';
import { ExamConfirmDialog, ExamCountList } from './exam/ExamConfirmDialog';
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
import {
  hasAnswer,
  isPaperQuestion,
  markingNote,
  markQuestion,
  type PaperAnswers,
  togglePick,
  totalMarks,
} from './exam/examMarks';
import { type QuestionStatus, STATUS_STYLE, sectionResults } from './exam/examSessionUtils';
import { typeKey } from './exam/PaperAnswerInput';
import { useExamDraftSync } from './exam/useExamDraftSync';
import { useExamIntegrity } from './exam/useExamIntegrity';
import { useExamLifecycle } from './exam/useExamLifecycle';
import { useExamQuestionOrder } from './exam/useExamQuestionOrder';
import { useExamSubmit } from './exam/useExamSubmit';
import { type TestRecord, useTestRecord } from './exam/useTestRecord';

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
  /** Title bar text (default: the topic) and a second line under it. */
  title?: string;
  subtitle?: string;
  /** A note under the title bar (e.g. a free preview). */
  notice?: ReactNode;
  /** One more button on the result screen. */
  resultAction?: { label: string; onClick: () => void };
  /**
   * A step shown instead of submitting, when the student goes past the last
   * question or submits (e.g. sign in to continue a preview). It gets a way
   * to see the score of what was answered and a way to go back.
   */
  gate?: (actions: { seeScore: () => void; close: () => void }) => ReactNode;
  /**
   * Practice papers: a button on each question shows its answer and
   * explanation during the test. Showing them locks that question's choice.
   */
  showExplanations?: boolean;
  /** Which test this is, when a signed-in person's attempt goes into their history. */
  record?: TestRecord;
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
  title,
  subtitle,
  notice,
  resultAction,
  gate,
  showExplanations = false,
  record,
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
  const [paperAnswers, setPaperAnswers] = useState<PaperAnswers>({});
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

  const [reviewing, setReviewing] = useState(false);
  const [confirm, setConfirm] = useState<'submit' | 'quit' | 'gate' | null>(null);
  const review = isSubmitted && reviewing;
  // Questions whose answer and explanation were opened during the test.
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const isRevealed = (index: number) => showExplanations && revealed.has(index);
  const lastIndex = displayQuestions.length - 1;
  const answeredCount = displayQuestions.filter((q, i) =>
    hasAnswer(q, answers[i], paperAnswers[i]),
  ).length;

  const getStatus = useCallback(
    (index: number): QuestionStatus => {
      const q = displayQuestions[index];
      const answered = hasAnswer(q, answers[index], paperAnswers[index]);
      if (isSubmitted) {
        const state = q ? markQuestion(q, answers[index], paperAnswers[index]).state : 'skipped';
        return state === 'given' ? 'skipped' : state;
      }
      const isMarked = marked.has(index);
      if (answered && isMarked) return 'marked_answered';
      if (answered) return 'answered';
      if (isMarked) return 'marked';
      if (visited.has(index)) return 'not_answered';
      return 'not_visited';
    },
    [answers, paperAnswers, visited, marked, isSubmitted, displayQuestions],
  );

  const currentQuestion = displayQuestions[currentQuestionIndex];
  const handlePaperAnswer = (answer: PaperAnswer) => {
    if (isSubmitted || isRevealed(currentQuestionIndex)) return;
    setPaperAnswers((prev) => ({ ...prev, [currentQuestionIndex]: answer }));
  };

  const handleOptionSelect = (optIndex: number) => {
    if (isSubmitted || isRevealed(currentQuestionIndex)) return;
    if (isPaperQuestion(currentQuestion)) {
      handlePaperAnswer(togglePick(paperAnswers[currentQuestionIndex], optIndex));
      return;
    }
    setAnswers((prev) => ({ ...prev, [currentQuestionIndex]: optIndex }));
  };

  const handleClearResponse = () => {
    if (isRevealed(currentQuestionIndex)) return;
    const newAnswers = { ...answers };
    delete newAnswers[currentQuestionIndex];
    setAnswers(newAnswers);
    const { [currentQuestionIndex]: _cleared, ...others } = paperAnswers;
    setPaperAnswers(others);
  };

  const handleSaveNext = () => {
    if (currentQuestionIndex < lastIndex) setCurrentQuestionIndex((prev) => prev + 1);
    else if (gate && !isSubmitted) setConfirm('gate');
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) setCurrentQuestionIndex((prev) => prev - 1);
  };

  const handleMarkReviewNext = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      next.add(currentQuestionIndex);
      return next;
    });
    handleSaveNext();
  };

  // The full-screen exam asks first; the embedded card submits straight away.
  const handleSubmit = () => {
    if (embedded) void finalizeSubmit(false);
    else setConfirm(gate ? 'gate' : 'submit');
  };

  const handleQuit = () => {
    if (isSubmitted || answeredCount === 0) onExit();
    else setConfirm('quit');
  };

  const leaveBrowserFullscreen = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement && !enableIntegrityWarnings) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, [enableIntegrityWarnings]);

  const exitExam = () => {
    leaveBrowserFullscreen();
    onExit();
  };

  // The page behind the full-screen exam does not scroll.
  useEffect(() => {
    if (embedded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [embedded]);

  // Keys: A–D or 1–4 choose, ← → move between questions.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyRef.current = (e: KeyboardEvent) => {
    if (embedded || confirm || questionMapOpen || fullscreenGateOpen || integrityWarning) return;
    if (isSubmitted && !reviewing) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // An enlarged figure has its own keys.
    if (document.querySelector('dialog[open]')) return;
    const target = e.target;
    if (
      target instanceof Element &&
      target.closest('input:not([type="radio"]), textarea, select, [contenteditable="true"]')
    )
      return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleSaveNext();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevious();
      return;
    }
    if (isSubmitted) return;
    const k = e.key.toLowerCase();
    if (currentQuestion?.scoring?.given === 'drawing') return;
    if (currentQuestion?.scoring?.kind === 'number') {
      if (!/^[\d.-]$/.test(k) && k !== 'backspace') return;
      e.preventDefault();
      const before = paperAnswers[currentQuestionIndex];
      const value = before && 'value' in before ? before.value : '';
      handlePaperAnswer({ value: typeKey(value, e.key) });
      return;
    }
    const options = currentQuestion?.options.length ?? 0;
    const pick = /^[a-f]$/.test(k) ? k.charCodeAt(0) - 97 : /^[1-6]$/.test(k) ? Number(k) - 1 : -1;
    if (pick >= 0 && pick < options) {
      e.preventDefault();
      handleOptionSelect(pick);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const calculateScore = () => totalMarks(displayQuestions, answers, paperAnswers);

  useTestRecord(record, isSubmitted, () => {
    const { correct, wrong } = calculateScore();
    return { correct, wrong, durationSeconds: Math.max(0, initialSeconds - timeLeftRef.current) };
  });

  const sections = useMemo(
    () => (isSubmitted ? sectionResults(displayQuestions, answers, paperAnswers) : []),
    [isSubmitted, displayQuestions, answers, paperAnswers],
  );

  const paletteParts = useExamPaletteParts({
    displayQuestions,
    currentQuestionIndex,
    getStatus,
    setCurrentQuestionIndex,
    setQuestionMapOpen,
    review,
  });

  if (isSavingResult && !isSubmitted) {
    return <ExamSavingScreen embedded={embedded} />;
  }

  if (isSubmitted && !reviewing) {
    return (
      <ExamScorecard
        embedded={embedded}
        topic={title ?? topic}
        testId={testId}
        serverSummary={serverSummary}
        local={calculateScore()}
        marking={markingNote(displayQuestions)}
        questionCount={displayQuestions.length}
        sections={sections}
        onExit={exitExam}
        exitButtonLabel={exitButtonLabel}
        onReview={
          embedded
            ? undefined
            : () => {
                setCurrentQuestionIndex(0);
                setReviewing(true);
              }
        }
        extraAction={resultAction}
      />
    );
  }

  const countsFor = (statuses: QuestionStatus[]) =>
    statuses.map((s) => ({
      label: STATUS_STYLE[s].label,
      count: displayQuestions.filter((_, i) => {
        const st = getStatus(i);
        return (st === 'marked_answered' ? 'answered' : st) === s;
      }).length,
      swatch: STATUS_STYLE[s].swatch,
    }));

  return (
    <div
      className={
        embedded
          ? 'relative z-10 mx-auto flex w-full max-w-2xl max-h-[min(72vh,640px)] min-h-[280px] flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white font-sans shadow-xs'
          : `fixed inset-0 z-120 flex flex-col overflow-hidden bg-white font-sans ${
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
        title={title ?? topic}
        subtitle={subtitle}
        answeredCount={answeredCount}
        review={review}
        onQuit={review ? exitExam : handleQuit}
      />
      {notice && !review ? <div className="shrink-0">{notice}</div> : null}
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
            paperAnswer={paperAnswers[currentQuestionIndex]}
            onPaperAnswer={handlePaperAnswer}
            handleOptionSelect={handleOptionSelect}
            setQuestionMapOpen={setQuestionMapOpen}
            review={review || isRevealed(currentQuestionIndex)}
            onShowExplanation={
              showExplanations && !isSubmitted && !isRevealed(currentQuestionIndex)
                ? () => setRevealed((prev) => new Set(prev).add(currentQuestionIndex))
                : undefined
            }
          />
          <ExamActionBar
            embedded={embedded}
            handleMarkReviewNext={handleMarkReviewNext}
            handleClearResponse={handleClearResponse}
            handleSaveNext={handleSaveNext}
            handleSubmit={handleSubmit}
            handlePrevious={handlePrevious}
            isFirst={currentQuestionIndex === 0}
            isLast={currentQuestionIndex === lastIndex && (review || !gate)}
            review={review}
            onBackToResults={() => setReviewing(false)}
          />
        </div>
        <ExamPaletteAside
          embedded={embedded}
          parts={paletteParts}
          handleSubmit={handleSubmit}
          review={review}
          onBackToResults={() => setReviewing(false)}
        />
      </div>

      <ExamPaletteSheet
        embedded={embedded}
        isLgExamLayout={isLgExamLayout}
        questionMapOpen={questionMapOpen}
        setQuestionMapOpen={setQuestionMapOpen}
        parts={paletteParts}
        handleSubmit={handleSubmit}
        review={review}
        onBackToResults={() => {
          setQuestionMapOpen(false);
          setReviewing(false);
        }}
      />

      {confirm === 'submit' && (
        <ExamConfirmDialog
          title="Submit the test?"
          confirmLabel="Submit test"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void finalizeSubmit(false);
          }}
        >
          <p className="mb-4">You cannot change your answers after you submit.</p>
          <ExamCountList items={countsFor(['answered', 'not_answered', 'marked', 'not_visited'])} />
        </ExamConfirmDialog>
      )}
      {confirm === 'gate' && gate
        ? gate({
            seeScore: () => {
              setConfirm(null);
              void finalizeSubmit(false);
            },
            close: () => setConfirm(null),
          })
        : null}
      {confirm === 'quit' && (
        <ExamConfirmDialog
          title="Leave the test?"
          confirmLabel="Leave"
          tone="danger"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            exitExam();
          }}
        >
          Your {answeredCount} {answeredCount === 1 ? 'answer' : 'answers'} will not be kept. Submit
          the test instead to see your score.
        </ExamConfirmDialog>
      )}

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
