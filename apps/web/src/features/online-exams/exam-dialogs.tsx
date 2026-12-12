import type { ExamSummary } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { SmallDialog } from '../class-tests/explorer/folder-dialog';
import { fromLocalInput, toLocalInput } from './exam-creator';
import { useExamChanges } from './use-online-exams';

/**
 * Changing a published online exam: its window and duration (only before it
 * opens and before anyone started, as the AI chat's reschedule tool), and a
 * copy with a new code and window.
 */

const BOX = 'h-10 w-full rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 text-sm';
const LABEL = 'grid gap-1.5 text-sm font-medium';

type Exam = Pick<ExamSummary, 'id' | 'name' | 'opensAt' | 'closesAt' | 'durationMinutes'>;

/** Whether the window may still change: not opened and nobody started. */
export const windowEditable = (exam: { opensAt: number; started: number }) =>
  exam.started === 0 && exam.opensAt > Date.now() / 1000;

function WindowFields({
  opens,
  closes,
  duration,
  onOpens,
  onCloses,
  onDuration,
}: {
  opens: string;
  closes: string;
  duration: number;
  onOpens: (v: string) => void;
  onCloses: (v: string) => void;
  onDuration: (v: number) => void;
}) {
  return (
    <>
      <label className={LABEL}>
        {t('exams.opens')}
        <input
          type="datetime-local"
          className={BOX}
          value={opens}
          onChange={(e) => onOpens(e.target.value)}
          required
        />
      </label>
      <label className={LABEL}>
        {t('exams.closes')}
        <input
          type="datetime-local"
          className={BOX}
          value={closes}
          min={opens}
          onChange={(e) => onCloses(e.target.value)}
          required
        />
      </label>
      <label className={LABEL}>
        {t('exams.duration')}
        <input
          type="number"
          className={`${BOX} max-w-40`}
          min={5}
          max={300}
          value={duration}
          onChange={(e) => onDuration(Number(e.target.value))}
          required
        />
      </label>
    </>
  );
}

export function EditWindowDialog({
  schoolId,
  exam,
  onClose,
}: {
  schoolId: string;
  exam: Exam;
  onClose: () => void;
}) {
  const { reschedule } = useExamChanges();
  const [opens, setOpens] = useState(() => toLocalInput(exam.opensAt));
  const [closes, setCloses] = useState(() => toLocalInput(exam.closesAt));
  const [duration, setDuration] = useState(exam.durationMinutes);
  return (
    <SmallDialog
      title={t('exams.editWindow')}
      submit={t('exams.saveWindow')}
      busy={reschedule.isPending}
      error={reschedule.error}
      onClose={onClose}
      onSubmit={() =>
        reschedule.mutate(
          {
            schoolId,
            examId: exam.id,
            body: {
              opensAt: fromLocalInput(opens),
              closesAt: fromLocalInput(closes),
              durationMinutes: duration,
            },
          },
          { onSuccess: onClose },
        )
      }
    >
      <p className="text-kiwi-muted text-sm">{t('exams.editWindowHint')}</p>
      <WindowFields
        opens={opens}
        closes={closes}
        duration={duration}
        onOpens={setOpens}
        onCloses={setCloses}
        onDuration={setDuration}
      />
    </SmallDialog>
  );
}

export function DuplicateExamDialog({
  schoolId,
  exam,
  onClose,
  onDone,
}: {
  schoolId: string;
  exam: Exam;
  onClose: () => void;
  onDone?: (examId: string) => void;
}) {
  const { duplicate } = useExamChanges();
  const length = exam.closesAt - exam.opensAt;
  const start = Math.ceil(Date.now() / 1000 / 300) * 300 + 3600;
  const [name, setName] = useState(() => t('exams.copyName', { name: exam.name }).slice(0, 200));
  const [opens, setOpens] = useState(() => toLocalInput(start));
  const [closes, setCloses] = useState(() => toLocalInput(start + length));
  const [duration, setDuration] = useState(exam.durationMinutes);
  return (
    <SmallDialog
      title={t('exams.duplicate')}
      submit={t('exams.duplicateSubmit')}
      busy={duplicate.isPending}
      error={duplicate.error}
      onClose={onClose}
      onSubmit={() =>
        duplicate.mutate(
          {
            schoolId,
            examId: exam.id,
            body: {
              name,
              opensAt: fromLocalInput(opens),
              closesAt: fromLocalInput(closes),
              durationMinutes: duration,
            },
          },
          {
            onSuccess: (data) => {
              onClose();
              onDone?.(data.exam.id);
            },
          },
        )
      }
    >
      <p className="text-kiwi-muted text-sm">{t('exams.duplicateHint')}</p>
      <label className={LABEL}>
        {t('exams.name')}
        <input
          className={BOX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
          required
        />
      </label>
      <WindowFields
        opens={opens}
        closes={closes}
        duration={duration}
        onOpens={setOpens}
        onCloses={setCloses}
        onDuration={setDuration}
      />
    </SmallDialog>
  );
}
