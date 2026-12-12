import { formatExamCode } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { AttemptList } from './attempt-list';
import { ScoreCard } from './score-card';
import { useExamLobby, useRetakeExam, useStartExam } from './use-online-tests';
import { untilText, when } from './when';

/** A test before, during and after: its rules, Start or Continue, then the result. */
export function ExamLobby({
  code,
  onTake,
  onReview,
  onBack,
}: {
  code: string;
  onTake: () => void;
  onReview: (attempt?: number) => void;
  onBack: () => void;
}) {
  const lobby = useExamLobby(code);
  const start = useStartExam(code);
  const retake = useRetakeExam(code);
  // Tick so "Opens in" counts down and Start appears on time.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const back = (
    <QuietButton onClick={onBack} className="inline-flex items-center gap-1 justify-self-start">
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t('take.backToTests')}
    </QuietButton>
  );

  if (lobby.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (lobby.isError) {
    return (
      <div className="mx-auto grid w-full max-w-2xl gap-4 p-4 sm:p-6">
        {back}
        <p role="alert">{failureText(lobby.error) ?? t('take.loadFailed')}</p>
      </div>
    );
  }

  const { exam, attempt, attempts, canRetake } = lobby.data;
  const offset = lobby.data.now - Math.floor(lobby.dataUpdatedAt / 1000);
  const now = Math.floor(Date.now() / 1000) + offset;
  const running = attempt?.status === 'in_progress' && now < attempt.deadline;
  const rules = t(exam.marksWrong > 0 ? 'take.rules' : 'take.rulesNoNegative', {
    count: exam.questionCount,
    duration: exam.durationMinutes,
    right: exam.marksCorrect,
    wrong: exam.marksWrong,
  });

  async function begin() {
    try {
      await start.mutateAsync();
      onTake();
    } catch {
      void lobby.refetch();
    }
  }

  async function again() {
    try {
      await retake.mutateAsync((attempt?.attemptNo ?? 1) + 1);
      onTake();
    } catch {
      void lobby.refetch();
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6">
      {back}
      <header className="grid gap-1">
        <p className="text-kiwi-muted text-sm">
          {t('take.by', { school: exam.schoolName })} · {formatExamCode(exam.code)}
        </p>
        <h1 className="font-semibold text-2xl tracking-tight">{exam.name}</h1>
        <p className="text-sm">{rules}</p>
        <p className="text-kiwi-muted text-sm">
          {t('take.window', { opens: when(exam.opensAt), closes: when(exam.closesAt) })}
        </p>
        {exam.maxAttempts > 1 && (
          <p className="text-kiwi-muted text-sm">
            {t('take.retakesAllowed', { n: exam.maxAttempts })}
          </p>
        )}
        {exam.requireFullscreen && (
          <p className="text-kiwi-muted text-sm">{t('take.fullscreenRule')}</p>
        )}
        {exam.violationLimit !== null && (
          <p className="text-kiwi-muted text-sm">
            {t('take.violationRule', { n: exam.violationLimit })}
          </p>
        )}
      </header>

      {attempt?.result ? (
        <div className="grid gap-3">
          <ScoreCard result={attempt.result} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onReview(attempt.attemptNo)}>{t('take.review')}</Button>
            {canRetake && (
              <Button onClick={again} disabled={retake.isPending}>
                {t(retake.isPending ? 'take.starting' : 'take.retake')}
              </Button>
            )}
          </div>
          {retake.isError && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {failureText(retake.error)}
            </p>
          )}
        </div>
      ) : running ? (
        <Button className="justify-self-start" onClick={onTake}>
          {t('take.continue')}
        </Button>
      ) : attempt && canRetake ? (
        <Button className="justify-self-start" onClick={again} disabled={retake.isPending}>
          {t(retake.isPending ? 'take.starting' : 'take.retake')}
        </Button>
      ) : attempt ? (
        <p className="rounded-xl bg-kiwi-hover px-4 py-3 text-sm">
          {attempt.status === 'submitted' ? t('take.submittedWait') : t('take.grading')}
        </p>
      ) : now < exam.opensAt ? (
        <p className="rounded-xl bg-kiwi-hover px-4 py-3 font-medium text-sm">
          {t('take.opensIn', { time: untilText(exam.opensAt - now) })}
        </p>
      ) : now >= exam.closesAt ? (
        <p className="rounded-xl bg-kiwi-hover px-4 py-3 text-sm">{t('take.closed')}</p>
      ) : (
        <div className="grid gap-2">
          <Button className="justify-self-start" onClick={begin} disabled={start.isPending}>
            {t(start.isPending ? 'take.starting' : 'take.start')}
          </Button>
          <p className="text-kiwi-muted text-sm">{t('take.startHint')}</p>
          {start.isError && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {failureText(start.error)}
            </p>
          )}
        </div>
      )}
      <AttemptList attempts={attempts} maxAttempts={exam.maxAttempts} onReview={onReview} />
    </div>
  );
}
