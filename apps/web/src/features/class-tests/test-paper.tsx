import { ArrowLeft, Printer } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { TESTS_PATH } from './paths';
import { shortDate } from './test-list';
import {
  useClassTest,
  useDeleteTest,
  useRemoveQuestion,
  useRenameTest,
  useReplaceQuestion,
} from './use-class-tests';

/** One test: its questions, with replace and remove, answers on demand, rename, print and delete. */
export function TestPaper({
  schoolId,
  testId,
  onBack,
}: {
  schoolId: string;
  testId: string;
  onBack: () => void;
}) {
  const test = useClassTest(schoolId, testId);
  const rename = useRenameTest(schoolId, testId);
  const replace = useReplaceQuestion(schoolId, testId);
  const remove = useRemoveQuestion(schoolId, testId);
  const del = useDeleteTest(schoolId);
  const [, navigate] = usePath();
  const [answers, setAnswers] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (test.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (test.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('tests.notFound')}
          <Button onClick={onBack}>{t('tests.back')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const { test: paper } = test.data;
  const busy = replace.isPending || remove.isPending;
  const error = replace.error ?? remove.error ?? rename.error ?? del.error;

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <QuietButton className="inline-flex items-center gap-1 justify-self-start" onClick={onBack}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('tests.back')}
      </QuietButton>
      <div className="grid gap-1">
        <input
          aria-label={t('tests.name')}
          defaultValue={paper.name}
          maxLength={200}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== paper.name) rename.mutate(name);
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="w-full rounded-lg bg-transparent px-1 font-semibold text-xl tracking-tight hover:bg-kiwi-hover focus:bg-kiwi-surface"
        />
        <p className="px-1 text-kiwi-muted text-xs">
          {t('tests.meta', {
            count: paper.questionCount,
            date: shortDate(paper.updatedAt),
            by: paper.createdBy ?? t('tests.someone'),
          })}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} />
          {t('tests.showAnswers')}
        </label>
        <span className="flex-1" />
        <Button
          className="inline-flex items-center gap-1.5"
          onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}/print`)}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </Button>
        {confirmDelete ? (
          <>
            <QuietButton onClick={() => setConfirmDelete(false)}>{t('review.cancel')}</QuietButton>
            <Button
              className="bg-rose-600 hover:bg-rose-700"
              disabled={del.isPending}
              onClick={() => del.mutate(testId, { onSuccess: onBack })}
            >
              {t('tests.deleteConfirm')}
            </Button>
          </>
        ) : (
          <QuietButton onClick={() => setConfirmDelete(true)}>{t('tests.delete')}</QuietButton>
        )}
      </div>
      {error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(error)}
        </p>
      )}
      {paper.questions.length === 0 && (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('tests.noQuestions')}</p>
      )}
      {paper.questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          question={q}
          number={i + 1}
          answers={answers}
          footer={
            <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-t pt-3">
              <span className="text-kiwi-muted text-xs">{q.chapterName}</span>
              <span className="flex-1" />
              <QuietButton disabled={busy} onClick={() => replace.mutate(q.id)}>
                {t('tests.replace')}
              </QuietButton>
              <QuietButton disabled={busy} onClick={() => remove.mutate(q.id)}>
                {t('tests.remove')}
              </QuietButton>
            </div>
          }
        />
      ))}
    </div>
  );
}
