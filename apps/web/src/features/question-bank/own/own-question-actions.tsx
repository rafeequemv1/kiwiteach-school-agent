import { ApiCallError, type OwnQuestion } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import { useDeleteOwnQuestion } from './use-own-questions';

const ACTION = 'border border-kiwi-border px-2.5 py-1 text-xs';

/**
 * Under an own question: pick it, edit it, add it to a test, delete it. A
 * delete asks first; when class tests use the question the API refuses and
 * this names the tests and offers to delete it anyway.
 */
export function OwnQuestionActions({
  schoolId,
  question,
  picked,
  onPick,
  onEdit,
  onAdd,
}: {
  schoolId: string;
  question: OwnQuestion;
  picked: boolean;
  onPick: () => void;
  onEdit: () => void;
  onAdd: () => void;
}) {
  const remove = useDeleteOwnQuestion(schoolId);
  const [confirming, setConfirming] = useState(false);
  const inUse =
    remove.error instanceof ApiCallError && remove.error.code === 'own_question_in_use'
      ? (remove.error.details?.tests ?? [])
      : null;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="mr-1 flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={picked} onChange={onPick} />
          {t('own.pick')}
        </label>
        <QuietButton className={ACTION} onClick={onEdit}>
          {t('own.edit')}
        </QuietButton>
        <QuietButton className={ACTION} onClick={onAdd}>
          {t('own.addToTest')}
        </QuietButton>
        <QuietButton className={`${ACTION} text-rose-600`} onClick={() => setConfirming(true)}>
          {t('own.delete')}
        </QuietButton>
        <span className="ml-auto text-kiwi-muted text-xs">
          {[
            question.subjectName,
            question.chapterName,
            question.source === 'ai_file'
              ? t('own.fromChat')
              : question.source === 'ai_chapter'
                ? t('forge.ai')
                : null,
            question.usedIn > 0 ? t('own.usedIn', { count: question.usedIn }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      {confirming && (
        <div
          role="alertdialog"
          aria-label={t('own.delete')}
          className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-500/10 p-2 text-sm"
        >
          {inUse ? (
            <>
              <span className="mr-auto">{t('own.inUse', { tests: inUse.join(', ') })}</span>
              <QuietButton
                className={`${ACTION} text-rose-600`}
                disabled={remove.isPending}
                onClick={() => remove.mutate({ id: question.id, force: true })}
              >
                {t('own.deleteAnyway')}
              </QuietButton>
            </>
          ) : (
            <>
              <span className="mr-auto">{t('own.confirmDelete')}</span>
              <QuietButton
                className={`${ACTION} text-rose-600`}
                disabled={remove.isPending}
                onClick={() => remove.mutate({ id: question.id, force: false })}
              >
                {t('own.delete')}
              </QuietButton>
            </>
          )}
          <QuietButton
            className={ACTION}
            onClick={() => {
              setConfirming(false);
              remove.reset();
            }}
          >
            {t('review.cancel')}
          </QuietButton>
        </div>
      )}
    </div>
  );
}
