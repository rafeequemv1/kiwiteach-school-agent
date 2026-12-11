import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { failureText } from '../review/errors';
import { ExamRunner } from './exam-runner';
import { useExamSession } from './use-online-tests';

/** /app/online-tests/<code>/take, full page: loads the paper and saved answers, then runs the test. */
export function ExamTake({ code, onExit }: { code: string; onExit: () => void }) {
  const session = useExamSession(code);
  const client = useQueryClient();
  const finished =
    session.data &&
    (session.data.attempt.status !== 'in_progress' || !session.data.questions.length);

  useEffect(() => {
    if (finished) onExit();
  }, [finished, onExit]);

  function done() {
    for (const key of [['exam-session', code], ['exam-lobby', code], ['my-exams']]) {
      void client.invalidateQueries({ queryKey: key });
    }
    onExit();
  }

  if (session.isPending || finished) {
    return (
      <div className="grid h-dvh place-items-center bg-kiwi-bg">
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      </div>
    );
  }
  if (session.isError) {
    return (
      <div className="grid h-dvh place-items-center bg-kiwi-bg p-4">
        <div className="grid justify-items-center gap-3 text-center">
          <p role="alert">{failureText(session.error)}</p>
          <div className="flex gap-2">
            <Button onClick={() => session.refetch()}>{t('common.retry')}</Button>
            <Button onClick={onExit}>{t('take.backToTest')}</Button>
          </div>
        </div>
      </div>
    );
  }
  return <ExamRunner session={session.data} onDone={done} />;
}
