import type { ExamSessionResponse } from '@kiwiteach/shared';
import { ChevronLeft, ChevronRight, CloudOff, Flag } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { isGiven, toggled } from '../question-bank/answer-value';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { FullscreenGate, IntegrityNotice, useNeedsFullscreen } from './integrity-gate';
import { Palette } from './palette';
import { examStorageKey, type SaveState, useExamAnswers } from './use-exam-answers';
import { clearIntegrity, useIntegrity } from './use-integrity';

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** Seconds left, counted against the server's clock rather than the device's. */
function useCountdown(deadline: number, serverNow: number) {
  const offset = useRef(serverNow * 1000 - Date.now());
  const left = () => Math.max(0, Math.round(deadline - (Date.now() + offset.current) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    const id = setInterval(() => setSeconds(left()), 1000);
    return () => clearInterval(id);
  });
  return seconds;
}

export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function SaveBadge({ state }: { state: SaveState }) {
  if (state === 'offline') {
    return (
      <span className="inline-flex items-center gap-1 text-amber-700 text-xs dark:text-amber-400">
        <CloudOff aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">{t('take.offline')}</span>
      </span>
    );
  }
  return (
    <span className="text-kiwi-muted text-xs" aria-live="polite">
      {t(state === 'saving' ? 'take.saving' : 'take.saved')}
    </span>
  );
}

/** The test itself: one question at a time, a palette, a timer, autosave and submit. */
export function ExamRunner({
  session,
  onDone,
}: {
  session: ExamSessionResponse;
  onDone: () => void;
}) {
  const { exam, attempt, questions } = session;
  const storageKey = examStorageKey(exam.id, attempt.attemptNo);
  const bump = useRef<() => void>(() => undefined);
  const [notice, setNotice] = useState(false);
  const needsFullscreen = useNeedsFullscreen(exam, false);
  const entered = useRef(!needsFullscreen);
  if (!needsFullscreen) entered.current = true;
  const integrity = useIntegrity({
    storageKey,
    active: !needsFullscreen,
    onEvent: () => {
      setNotice(true);
      bump.current();
    },
  });
  const work = useExamAnswers(exam.id, session.answers, attempt.attemptNo, integrity.counts);
  bump.current = work.bump;
  const seconds = useCountdown(attempt.deadline, session.now);
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const question = questions[index];
  const answered = questions.filter((q) => isGiven(work.answers[q.id])).length;
  const left = questions.length - answered;

  const submit = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      await work.submit();
      clearIntegrity(storageKey);
      onDone();
    } catch (err) {
      // If this fails at the deadline, the server submits the saved answers anyway.
      setError(err);
      setSubmitting(false);
    }
  }, [work, onDone, storageKey]);

  // Too many integrity events: the server hands the attempt in; follow it.
  const overLimit =
    work.handedIn || (exam.violationLimit !== null && integrity.total >= exam.violationLimit);
  const timeUp = seconds === 0 || overLimit;
  const autoSubmitted = useRef(false);
  useEffect(() => {
    // Once only; after a failure the student retries, and the server's alarm submits regardless.
    if (timeUp && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submit();
    }
  }, [timeUp, submit]);

  const go = useCallback(
    (i: number) => setIndex(Math.min(Math.max(i, 0), questions.length - 1)),
    [questions.length],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || !question || confirming) return;
      // An enlarged figure has its own keys.
      if (document.querySelector('dialog[open]')) return;
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      const option = KEYS.indexOf(key) >= 0 ? KEYS.indexOf(key) : Number(key) - 1;
      if (option >= 0 && option < question.options.length) {
        const several = question.kind === 'multi';
        work.choose(question.id, several ? toggled(work.answers[question.id], option) : option);
      } else if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, index, go, work, confirming]);

  if (!question) return null;
  const chosen = work.answers[question.id] ?? null;
  const isMarked = work.marked.has(question.id);
  const urgent = seconds <= 300;

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-kiwi-bg">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-kiwi-border border-b bg-kiwi-sidebar px-4 py-2">
        <h1 className="min-w-0 flex-1 truncate font-semibold">{exam.name}</h1>
        <SaveBadge state={work.state} />
        <span
          role="timer"
          aria-label={t('take.timeLeft')}
          className={`rounded-lg px-2.5 py-1 font-mono font-semibold tabular-nums ${
            urgent ? 'bg-kiwi-danger/10 text-kiwi-danger' : 'bg-kiwi-hover'
          }`}
        >
          {clock(seconds)}
        </span>
        <Button onClick={() => setConfirming(true)} disabled={submitting}>
          {t('take.submit')}
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_18rem]">
        <main className="mx-auto grid w-full max-w-3xl content-start gap-3 p-4 sm:p-6">
          <p className="text-kiwi-muted text-sm">
            {t('take.question', { n: index + 1, total: questions.length })}
          </p>
          <QuestionCard
            flaggable
            key={question.id}
            question={{ ...question, correctIndex: null, explanation: null, topicTag: null }}
            number={index + 1}
            answers={false}
            tags={false}
            selected={chosen}
            onSelect={(i) => work.choose(question.id, i)}
            onAnswer={(value) => work.choose(question.id, value)}
            footer={
              question.kind === 'multi' && (
                <p className="text-kiwi-muted text-sm">
                  {t(exam.marksCorrect >= 4 ? 'take.severalPartMarks' : 'take.severalHint')}
                </p>
              )
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <QuietButton onClick={() => go(index - 1)} disabled={index === 0}>
              <ChevronLeft aria-hidden="true" className="-ml-1 inline size-4" />
              {t('take.prev')}
            </QuietButton>
            <QuietButton onClick={() => work.choose(question.id, null)} disabled={chosen === null}>
              {t('take.clear')}
            </QuietButton>
            <QuietButton onClick={() => work.toggleMark(question.id)} aria-pressed={isMarked}>
              <Flag aria-hidden="true" className="-ml-1 mr-1 inline size-4" />
              {t(isMarked ? 'take.unmark' : 'take.mark')}
            </QuietButton>
            <Button
              className="ml-auto"
              onClick={() => go(index + 1)}
              disabled={index === questions.length - 1}
            >
              {t('take.next')}
              <ChevronRight aria-hidden="true" className="-mr-1 inline size-4" />
            </Button>
          </div>
        </main>
        <aside className="border-kiwi-border border-t p-4 lg:border-t-0 lg:border-l">
          <Palette
            questions={questions}
            answers={work.answers}
            marked={work.marked}
            current={index}
            onOpen={go}
          />
        </aside>
      </div>

      {needsFullscreen && !timeUp && !submitting && <FullscreenGate again={entered.current} />}
      {notice && !timeUp && (
        <IntegrityNotice
          total={integrity.total}
          limit={exam.violationLimit}
          onHide={() => setNotice(false)}
        />
      )}
      {(confirming || timeUp || submitting) && (
        <Dialog
          role="alertdialog"
          labelledBy="submit-title"
          onClose={() => {
            if (!timeUp && !submitting) setConfirming(false);
          }}
        >
          <div className="grid w-full max-w-sm gap-4 rounded-2xl bg-kiwi-surface p-5 shadow-xl">
            <p id="submit-title" className="font-medium">
              {overLimit
                ? t('take.integritySubmitted')
                : timeUp
                  ? t('take.timeUpNow')
                  : submitting
                    ? t('take.submitting')
                    : left > 0
                      ? t('take.submitConfirm', { left })
                      : t('take.submitConfirmAll')}
            </p>
            {error !== null && <p className="text-kiwi-danger text-sm">{failureText(error)}</p>}
            {!submitting && (
              <div className="flex flex-wrap justify-end gap-2">
                {!timeUp && (
                  <QuietButton onClick={() => setConfirming(false)}>
                    {t('take.keepGoing')}
                  </QuietButton>
                )}
                <Button onClick={() => void submit()}>{t('take.submitYes')}</Button>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
