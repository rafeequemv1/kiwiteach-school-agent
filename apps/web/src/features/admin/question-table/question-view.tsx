import type { QuestionTableRow } from '@kiwiteach/shared';
import { X } from 'lucide-react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { QuestionCard } from '../../question-bank/question-card';

/** One question as students see it, with everything the bank knows about it (QdbQuestionViewModal). */
export function QuestionViewDialog({
  row,
  onClose,
  onEdit,
}: {
  row: QuestionTableRow;
  onClose: () => void;
  onEdit: () => void;
}) {
  const facts: [string, string | null][] = [
    [t('qtable.col.chapter'), row.orphan ? t('qtable.orphan') : row.chapterName],
    [t('qtable.storedChapter'), row.storedChapterName],
    [t('own.subject'), row.subjectName],
    [t('qtable.class'), row.className],
    [t('qtable.col.time'), row.timeToSolve === null ? null : `${row.timeToSolve}s`],
    [t('qtable.col.rating'), row.qualityRating === null ? null : `${row.qualityRating}/5`],
    [t('qtable.batch'), row.studentBatch],
    [t('qtable.id'), row.question.id],
  ];
  return (
    <Dialog label={t('qtable.viewTitle')} onClose={onClose} closeOnBackdrop>
      <div className="grid max-h-[90dvh] w-full max-w-3xl gap-4 overflow-y-auto rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 text-kiwi-text shadow-raised">
        <div className="flex items-center gap-2">
          <h2 className="mr-auto font-semibold">{t('qtable.viewTitle')}</h2>
          <Button onClick={onEdit}>{t('own.edit')}</Button>
          <QuietButton aria-label={t('own.close')} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </QuietButton>
        </div>
        <QuestionCard question={row.question} number={1} />
        {row.sourceFigureUrl && (
          <figure className="grid gap-1">
            <figcaption className="text-kiwi-muted text-xs">{t('qtable.sourceFigure')}</figcaption>
            <img
              src={row.sourceFigureUrl}
              alt={t('qtable.sourceFigure')}
              className="max-h-64 justify-self-start rounded border border-kiwi-border"
            />
          </figure>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-kiwi-muted">{label}</dt>
              <dd className="break-all">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Dialog>
  );
}
