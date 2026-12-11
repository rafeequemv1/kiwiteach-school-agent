import { ApiCallError, formatExamCode } from '@kiwiteach/shared';
import { ArrowLeft, Users } from 'lucide-react';
import { errorMessage, t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ExamLobby } from './exam-lobby';
import { useCodeLookup, useJoinClass } from './use-online-tests';

/** A code from a student: a test opens its lobby, a class asks to join it. */
export function CodeGate({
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
  const lookup = useCodeLookup(code);
  if (lookup.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (lookup.isError) {
    const message =
      lookup.error instanceof ApiCallError
        ? (errorMessage(lookup.error.code) ?? t('error.generic'))
        : t('error.generic');
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {message}
          <Button onClick={onBack}>{t('take.backToTests')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  if (lookup.data.kind === 'exam') {
    return <ExamLobby code={code} onTake={onTake} onReview={onReview} onBack={onBack} />;
  }
  if (lookup.data.kind === 'staff') {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('join.staffCode')}
          <Button onClick={onBack}>{t('take.backToTests')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  return <JoinClass code={code} info={lookup.data} onBack={onBack} />;
}

function JoinClass({
  code,
  info,
  onBack,
}: {
  code: string;
  info: { className: string; schoolName: string; joined: boolean };
  onBack: () => void;
}) {
  const join = useJoinClass(code);
  const done = info.joined || join.isSuccess;
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <QuietButton onClick={onBack} className="inline-flex items-center gap-1 justify-self-start">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('take.backToTests')}
      </QuietButton>
      <section className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 sm:p-6">
        <Users aria-hidden="true" className="size-8 text-brand-600 dark:text-brand-500" />
        <h1 className="font-semibold text-xl tracking-tight">
          {t('join.title', { className: info.className })}
        </h1>
        <p className="text-kiwi-muted text-sm">
          {t('join.at', { school: info.schoolName })} · {formatExamCode(code)}
        </p>
        {done ? (
          <>
            <p role="status" className="font-medium">
              {join.isSuccess
                ? t('join.done', { className: info.className, school: info.schoolName })
                : t('join.already')}
            </p>
            <Button className="justify-self-start" onClick={onBack}>
              {t('section.onlineTests')}
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm">{t('join.explain')}</p>
            {join.error && (
              <p role="alert" className="text-kiwi-danger text-sm">
                {failureText(join.error)}
              </p>
            )}
            <Button
              className="justify-self-start"
              disabled={join.isPending}
              onClick={() => join.mutate()}
            >
              {join.isPending ? t('join.joining') : t('join.button')}
            </Button>
          </>
        )}
      </section>
    </div>
  );
}
