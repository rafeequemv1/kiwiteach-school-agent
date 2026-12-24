import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  Copy,
  Hand,
  Printer,
  Redo2,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { QuestionCard } from '../question-bank/question-card';
import { useBankChapters } from '../question-bank/use-bank';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ManualPickModal } from './creator/manual-pick';
import { QuestionControls } from './paper/question-controls';
import { usePaperHistory } from './paper/use-paper-history';
import { TESTS_PATH } from './paths';
import { shownStatus, TestDetailsDialog, useSchoolClasses } from './test-details-dialog';
import { shortDate } from './test-list';
import {
  type ReplaceOptions,
  useClassTest,
  useDeleteTest,
  useDuplicateTest,
  useRemoveQuestion,
  useRenameTest,
  useReplaceQuestion,
  useSetQuestions,
  useUpdateTest,
} from './use-class-tests';
import { WrittenBadge, WrittenQuestionList } from './written-test';

const TOOL = 'inline-flex items-center gap-1.5';

/**
 * One test: its questions with replace (by difficulty, style or topic),
 * remove, reorder, add by hand, undo and redo; answers on demand; its status,
 * date and classes; rename, duplicate, print and delete.
 */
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
  const setQuestions = useSetQuestions(schoolId, testId);
  const updateTest = useUpdateTest(schoolId);
  const duplicate = useDuplicateTest(schoolId);
  const del = useDeleteTest(schoolId);
  const bank = useBankChapters(schoolId);
  const classes = useSchoolClasses(schoolId);
  const history = usePaperHistory();
  const [, navigate] = usePath();
  const [answers, setAnswers] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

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
  // A written paper's questions are its own: no bank edits, no OMR results (written-test.tsx).
  const written = paper.paperKind === 'written';
  const ids = paper.questions.map((q) => q.id);
  const busy = replace.isPending || remove.isPending || setQuestions.isPending;
  const error =
    replace.error ??
    remove.error ??
    setQuestions.error ??
    rename.error ??
    del.error ??
    duplicate.error;
  const status = shownStatus(paper);
  const classNames = new Map((classes.data?.classes ?? []).map((c) => [c.id, c.name]));

  const reorder = (next: string[]) =>
    setQuestions.mutate(next, { onSuccess: () => history.record(ids) });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length || from === to) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    reorder(next);
  };
  const step = (which: 'undo' | 'redo') => {
    const plan = which === 'undo' ? history.undo(ids) : history.redo(ids);
    if (plan) setQuestions.mutate(plan.target, { onSuccess: plan.done });
  };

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
        <p className="flex flex-wrap items-center gap-2 px-1 text-xs">
          {written && <WrittenBadge />}
          <span className="rounded-full border border-kiwi-border bg-kiwi-surface-muted px-2 py-0.5 font-medium">
            {t(`testStatus.${status}`)}
          </span>
          <span className="text-kiwi-muted">
            {paper.scheduledOn
              ? t('paper.on', {
                  date: shortDate(Date.parse(`${paper.scheduledOn}T00:00:00`) / 1000),
                })
              : t('paper.noDate')}
            {' · '}
            {paper.classIds.length > 0
              ? paper.classIds.map((id) => classNames.get(id) ?? '—').join(', ')
              : t('paper.noClasses')}
          </span>
          <QuietButton className={TOOL} onClick={() => setEditing(true)}>
            <CalendarDays aria-hidden="true" className="size-3.5" />
            {t('testMenu.details')}
          </QuietButton>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} />
          {t('tests.showAnswers')}
        </label>
        {!written && (
          <>
            <QuietButton
              className={TOOL}
              aria-label={t('paper.undo')}
              title={t('paper.undo')}
              disabled={!history.canUndo || busy}
              onClick={() => step('undo')}
            >
              <Undo2 aria-hidden="true" className="size-4" />
            </QuietButton>
            <QuietButton
              className={TOOL}
              aria-label={t('paper.redo')}
              title={t('paper.redo')}
              disabled={!history.canRedo || busy}
              onClick={() => step('redo')}
            >
              <Redo2 aria-hidden="true" className="size-4" />
            </QuietButton>
            <QuietButton
              className={TOOL}
              disabled={!bank.isSuccess}
              onClick={() => setAdding(true)}
            >
              <Hand aria-hidden="true" className="size-4" />
              {t('paper.add')}
            </QuietButton>
          </>
        )}
        <span className="flex-1" />
        <QuietButton
          className={TOOL}
          disabled={duplicate.isPending}
          onClick={() =>
            duplicate.mutate(testId, {
              onSuccess: (data) => navigate(`${TESTS_PATH}/${schoolId}/${data.test.id}`),
            })
          }
        >
          <Copy aria-hidden="true" className="size-4" />
          {t('testMenu.duplicate')}
        </QuietButton>
        <Button
          className={TOOL}
          onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}/print`)}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </Button>
        {!written && (
          <QuietButton
            className={TOOL}
            onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}/results`)}
          >
            <ClipboardCheck aria-hidden="true" className="size-4" />
            {t('omr.resultsButton')}
          </QuietButton>
        )}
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
      {paper.questionCount === 0 && (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('tests.noQuestions')}</p>
      )}
      {written && (
        <WrittenQuestionList questions={paper.written} subject={paper.subject} answers={answers} />
      )}
      <ol aria-label={t('paper.questions')} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {paper.questions.map((q, i) => (
          <li
            key={q.id}
            draggable={!busy}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => dragFrom !== null && e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null) move(dragFrom, i);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            className={dragFrom === i ? 'opacity-50' : ''}
          >
            <QuestionCard
              flaggable
              question={q}
              number={i + 1}
              answers={answers}
              footer={
                <QuestionControls
                  number={i + 1}
                  chapterName={q.chapterName}
                  hasTopic={!!q.topicTag}
                  first={i === 0}
                  last={i === paper.questions.length - 1}
                  busy={busy}
                  onMove={(by) => move(i, i + by)}
                  onReplace={(options: ReplaceOptions) =>
                    replace.mutate(
                      { questionId: q.id, options },
                      { onSuccess: () => history.record(ids) },
                    )
                  }
                  onRemove={() => remove.mutate(q.id, { onSuccess: () => history.record(ids) })}
                />
              }
            />
          </li>
        ))}
      </ol>
      {editing && (
        <TestDetailsDialog
          schoolId={schoolId}
          test={paper}
          onSave={(patch) => updateTest.mutateAsync({ testId, ...patch })}
          onClose={() => setEditing(false)}
        />
      )}
      {adding && bank.data && (
        <ManualPickModal
          schoolId={schoolId}
          bank={bank.data}
          exclude={new Set(ids)}
          onPick={(qs) => reorder([...ids, ...qs.map((q) => q.id)])}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}
