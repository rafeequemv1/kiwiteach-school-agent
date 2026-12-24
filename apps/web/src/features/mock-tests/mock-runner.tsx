import type { ResponseOf, routes } from '@kiwiteach/shared';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { clock } from '../online-tests/exam-runner';
import { Palette } from '../online-tests/palette';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { type Draft, readDraft, useMockSubmit, writeDraft } from './use-mock-tests';

type Paper = ResponseOf<typeof routes.mockPaper>;

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f'];
const now = () => Math.floor(Date.now() / 1000);

/** A mock test: one question at a time, a palette and a timer. Answers stay in this browser until submitted. */
export function MockRunner({
  paper,
  onDone,
}: {
  paper: Paper;
  onDone: (attemptId: string) => void;
}) {
  const { test, questions } = paper;
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = readDraft(test.id);
    // A draft from long ago starts over rather than submitting itself on open.
    const stale = saved && now() > saved.startedAt + test.durationMinutes * 60 + 3600;
    return saved && !stale ? saved : { startedAt: now(), answers: {}, marked: [] };
  });
  const deadline = draft.startedAt + test.durationMinutes * 60;
  const [seconds, setSeconds] = useState(() => Math.max(0, deadline - now()));
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const submit = useMockSubmit(test.id);

  useEffect(() => writeDraft(test.id, draft), [test.id, draft]);
  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.max(0, deadline - now())), 1000);
    return () => clearInterval(id);
  }, [deadline]);

  const send = useCallback(() => {
    if (submit.isPending) return;
    submit.mutate(
      {
        answers: draft.answers,
        durationSeconds: Math.min(now() - draft.startedAt, test.durationMinutes * 60),
      },
      {
        onSuccess: ({ attemptId }) => {
          writeDraft(test.id, null);
          onDone(attemptId);
        },
      },
    );
  }, [submit, draft, test, onDone]);

  const timeUp = seconds === 0;
  const autoSent = useRef(false);
  useEffect(() => {
    if (timeUp && !autoSent.current) {
      autoSent.current = true;
      send();
    }
  }, [timeUp, send]);

  const choose = useCallback(
    (questionId: string, option: number | null) =>
      setDraft((d) => {
        const answers = { ...d.answers };
        if (option === null) delete answers[questionId];
        else answers[questionId] = option;
        return { ...d, answers };
      }),
    [],
  );
  const go = useCallback(
    (i: number) => setIndex(Math.min(Math.max(i, 0), questions.length - 1)),
    [questions.length],
  );
  const question = questions[index];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || !question || confirming) return;
      // An enlarged figure has its own keys.
      if (document.querySelector('dialog[open]')) return;
      if ((e.target as HTMLElement).closest('textarea, select')) return;
      const key = e.key.toLowerCase();
      const option = KEYS.indexOf(key) >= 0 ? KEYS.indexOf(key) : Number(key) - 1;
      if (option >= 0 && option < question.options.length) choose(question.id, option);
      else if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, index, go, choose, confirming]);

  if (!question) return null;
  const chosen = draft.answers[question.id] ?? null;
  const marked = new Set(draft.marked);
  const left = questions.filter((q) => draft.answers[q.id] === undefined).length;
  const toggleMark = () =>
    setDraft((d) => ({
      ...d,
      marked: marked.has(question.id)
        ? d.marked.filter((m) => m !== question.id)
        : [...d.marked, question.id],
    }));

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-kiwi-bg">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-kiwi-border border-b bg-kiwi-sidebar px-4 py-2">
        <h1 className="min-w-0 flex-1 truncate font-semibold">{test.title}</h1>
        <span
          role="timer"
          aria-label={t('take.timeLeft')}
          className={`rounded-lg px-2.5 py-1 font-mono font-semibold tabular-nums ${
            seconds <= 300 ? 'bg-kiwi-danger/10 text-kiwi-danger' : 'bg-kiwi-hover'
          }`}
        >
          {clock(seconds)}
        </span>
        <Button onClick={() => setConfirming(true)} disabled={submit.isPending}>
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
            question={{ ...question, correctIndex: null, explanation: null }}
            number={index + 1}
            answers={false}
            tags={false}
            selected={chosen}
            onSelect={(i) => choose(question.id, i)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <QuietButton onClick={() => go(index - 1)} disabled={index === 0}>
              <ChevronLeft aria-hidden="true" className="-ml-1 inline size-4" />
              {t('take.prev')}
            </QuietButton>
            <QuietButton onClick={() => choose(question.id, null)} disabled={chosen === null}>
              {t('take.clear')}
            </QuietButton>
            <QuietButton onClick={toggleMark} aria-pressed={marked.has(question.id)}>
              <Flag aria-hidden="true" className="-ml-1 mr-1 inline size-4" />
              {t(marked.has(question.id) ? 'take.unmark' : 'take.mark')}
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
            answers={draft.answers}
            marked={marked}
            current={index}
            onOpen={go}
          />
        </aside>
      </div>
      {(confirming || timeUp || submit.isPending) && (
        <Dialog
          role="alertdialog"
          labelledBy="mock-submit-title"
          onClose={() => {
            if (!timeUp && !submit.isPending) setConfirming(false);
          }}
        >
          <div className="grid w-full max-w-sm gap-4 rounded-2xl bg-kiwi-surface p-5 shadow-xl">
            <p id="mock-submit-title" className="font-medium">
              {submit.isPending
                ? t('take.submitting')
                : timeUp
                  ? t('take.timeUpNow')
                  : left > 0
                    ? t('take.submitConfirm', { left })
                    : t('take.submitConfirmAll')}
            </p>
            {submit.error && (
              <p className="text-kiwi-danger text-sm">{failureText(submit.error)}</p>
            )}
            {!submit.isPending && (
              <div className="flex flex-wrap justify-end gap-2">
                {!timeUp && (
                  <QuietButton onClick={() => setConfirming(false)}>
                    {t('take.keepGoing')}
                  </QuietButton>
                )}
                <Button onClick={send}>{t('take.submitYes')}</Button>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
