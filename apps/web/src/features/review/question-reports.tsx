import type { ResponseOf, routes } from '@kiwiteach/shared';
import { RETIRE_REASONS } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { QuestionCard } from '../question-bank/question-card';
import { useRetire } from '../question-bank/tools/use-content';
import { failureText } from './errors';
import { QuestionEdit } from './question-edit';
import { useDismissReports, useQuestionReports } from './use-review-admin';

type Report = ResponseOf<typeof routes.questionReports>['reports'][number];

type Reason = (typeof RETIRE_REASONS)[number];

/** For KiwiTeach operators: questions schools reported, to fix and dismiss, or retire. */
export function QuestionReports() {
  const reports = useQuestionReports();
  const retire = useRetire();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState<Reason>('out_of_syllabus');
  if (reports.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (reports.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => reports.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const list = reports.data.reports;
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-kiwi-muted text-sm">{t('reports.count', { count: list.length })}</p>
        {list.length > 0 && (
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <select
              aria-label={t('content.reason')}
              className={`${SELECT} w-auto`}
              value={reason}
              onChange={(e) => setReason(e.target.value as Reason)}
            >
              {RETIRE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {t(`content.reason.${r}`)}
                </option>
              ))}
            </select>
            <Button
              disabled={picked.size === 0 || retire.isPending}
              onClick={() =>
                retire.mutate(
                  { questionIds: [...picked], reason },
                  { onSuccess: () => setPicked(new Set()) },
                )
              }
            >
              {t('content.retireSelected', { count: picked.size })}
            </Button>
          </span>
        )}
      </div>
      {retire.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(retire.error)}
        </p>
      )}
      {list.length === 0 && (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('reports.none')}</p>
      )}
      {list.map((r, i) => (
        <ReportItem
          key={r.question.id}
          report={r}
          number={i + 1}
          picked={picked.has(r.question.id)}
          onPick={(on) =>
            setPicked((old) => {
              const next = new Set(old);
              if (on) next.add(r.question.id);
              else next.delete(r.question.id);
              return next;
            })
          }
        />
      ))}
    </div>
  );
}

function ReportItem({
  report,
  number,
  picked,
  onPick,
}: {
  report: Report;
  number: number;
  picked: boolean;
  onPick: (on: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const dismiss = useDismissReports();
  return (
    <article aria-label={t('reports.item', { n: number })} className="grid gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <input
          type="checkbox"
          aria-label={t('content.pick', { n: number })}
          checked={picked}
          onChange={(e) => onPick(e.target.checked)}
        />
        <span className="font-medium">{report.chapterName}</span>
        <span className="text-kiwi-muted text-xs">{report.schools.join(', ')}</span>
        {report.reasons.map((reason) => (
          <span
            key={reason}
            className="rounded-full bg-rose-500/10 px-2 py-0.5 text-rose-700 text-xs dark:text-rose-300"
          >
            {t(`report.${reason}.on`)}
          </span>
        ))}
      </div>
      <QuestionCard question={report.question} number={number} />
      {editing ? (
        <QuestionEdit question={report.question} onClose={() => setEditing(false)} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <QuietButton onClick={() => setEditing(true)}>{t('admin.editQuestion')}</QuietButton>
          <Button disabled={dismiss.isPending} onClick={() => dismiss.mutate(report.question.id)}>
            {t('reports.dismiss')}
          </Button>
          {dismiss.error && (
            <p role="alert" className="text-rose-600 text-sm">
              {failureText(dismiss.error)}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
