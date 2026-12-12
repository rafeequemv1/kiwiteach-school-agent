import type { ResponseOf, routes } from '@kiwiteach/shared';
import { RETIRE_REASONS } from '@kiwiteach/shared';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { MathText } from '../question-bank/math';
import { QuestionCard } from '../question-bank/question-card';
import { useRetire } from '../question-bank/tools/use-content';
import { failureText } from './errors';
import { QuestionEdit } from './question-edit';
import { EMPTY_TEXT, MINI_SELECT, SMALL_ACTION } from './review-ui';
import { useDismissReports, useQuestionReports } from './use-review-admin';

type Report = ResponseOf<typeof routes.questionReports>['reports'][number];
type Reason = (typeof RETIRE_REASONS)[number];

const META = 'rounded border border-kiwi-border bg-kiwi-surface-muted px-2 py-1';

/**
 * The old "Teacher flags": questions schools reported, as cards with the
 * reason and who reported them, to fix and dismiss, or retire.
 */
export function QuestionReports() {
  const reports = useQuestionReports();
  const retire = useRetire();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState<Reason>('out_of_syllabus');
  const list = reports.data?.reports ?? [];
  return (
    <div className="grid gap-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
        <div>
          <h2 className="font-semibold text-kiwi-text text-sm">{t('flags.teacherTitle')}</h2>
          <p className="text-[11px] text-kiwi-muted">
            {reports.data ? t('reports.count', { count: list.length }) : t('common.loading')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {list.length > 0 && (
            <>
              <select
                aria-label={t('content.reason')}
                className={`${MINI_SELECT} w-auto`}
                value={reason}
                onChange={(e) => setReason(e.target.value as Reason)}
              >
                {RETIRE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`content.reason.${r}`)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-[10px] text-rose-700 uppercase tracking-wide hover:bg-rose-100 disabled:opacity-50 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
                disabled={picked.size === 0 || retire.isPending}
                onClick={() =>
                  retire.mutate(
                    { questionIds: [...picked], reason },
                    { onSuccess: () => setPicked(new Set()) },
                  )
                }
              >
                {t('content.retireSelected', { count: picked.size })}
              </button>
            </>
          )}
          <button
            type="button"
            className={`${SMALL_ACTION} inline-flex items-center gap-1.5`}
            disabled={reports.isFetching}
            onClick={() => void reports.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3" />
            {t('adminUi.refresh')}
          </button>
        </div>
      </div>
      {retire.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(retire.error)}
        </p>
      )}
      {reports.isError && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(reports.error)}
        </p>
      )}
      {reports.data && list.length === 0 && (
        <p className={`${EMPTY_TEXT} rounded-lg border border-kiwi-border bg-kiwi-surface py-10`}>
          {t('reports.none')}
        </p>
      )}
      {list.map((r, i) => (
        <ReportCard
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

function ReportCard({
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
  const [open, setOpen] = useState<'preview' | 'edit' | null>(null);
  const dismiss = useDismissReports();
  return (
    <article
      aria-label={t('reports.item', { n: number })}
      className="rounded-lg border border-kiwi-border bg-kiwi-surface p-3.5 shadow-sm"
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <label className="flex min-w-0 items-start gap-2">
          <input
            type="checkbox"
            className="mt-1"
            aria-label={t('content.pick', { n: number })}
            checked={picked}
            onChange={(e) => onPick(e.target.checked)}
          />
          <span className="min-w-0">
            <MathText
              text={report.question.questionText}
              className="line-clamp-2 font-semibold text-kiwi-text text-sm"
            />
            <span className="mt-1 block font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
              {report.chapterName ?? '—'}
            </span>
          </span>
        </label>
        <span className="flex shrink-0 flex-wrap justify-end gap-1">
          {report.reasons.map((reason) => (
            <span
              key={reason}
              className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-semibold text-[9px] text-rose-700 uppercase tracking-wide dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
            >
              {t(`report.${reason}.on`)}
            </span>
          ))}
        </span>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] text-kiwi-text-2">
        {report.schools.map((s) => (
          <span key={s} className={META}>
            {s}
          </span>
        ))}
      </div>
      {open === 'preview' && <QuestionCard question={report.question} number={number} />}
      {open === 'edit' && <QuestionEdit question={report.question} onClose={() => setOpen(null)} />}
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        {dismiss.error && (
          <p role="alert" className="mr-auto text-rose-600 text-xs">
            {failureText(dismiss.error)}
          </p>
        )}
        <button
          type="button"
          className={SMALL_ACTION}
          aria-expanded={open === 'preview'}
          onClick={() => setOpen(open === 'preview' ? null : 'preview')}
        >
          {t('flags.preview')}
        </button>
        <button
          type="button"
          className={SMALL_ACTION}
          onClick={() => setOpen(open === 'edit' ? null : 'edit')}
        >
          {t('admin.editQuestion')}
        </button>
        <button
          type="button"
          className="rounded-md border border-zinc-900 bg-zinc-900 px-2.5 py-1.5 font-semibold text-[10px] text-white uppercase tracking-wide hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate(report.question.id)}
        >
          {t('reports.dismiss')}
        </button>
      </div>
    </article>
  );
}
