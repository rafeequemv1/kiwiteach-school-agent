import type { BankQuestion, FlagReason } from '@kiwiteach/shared';
import { Flag } from 'lucide-react';
import { t } from '../../i18n';
import { useReportQuestion } from './use-bank';

/** Report a question as out of syllabus or with a wrong figure; the school's tests then skip it. */
export function ReportButtons({
  schoolId,
  question,
  reported,
}: {
  schoolId: string;
  question: BankQuestion;
  reported: readonly string[];
}) {
  const report = useReportQuestion(schoolId);
  const hasFigure =
    !!question.figureUrl ||
    Object.keys(question.stemImageUrls).length > 0 ||
    Object.keys(question.optionImageUrls).length > 0;
  const reasons: FlagReason[] = hasFigure
    ? ['out_of_syllabus', 'incorrect_figure']
    : ['out_of_syllabus'];
  return (
    <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-t pt-3 print:hidden">
      <Flag aria-hidden="true" className="size-3.5 text-kiwi-muted" />
      {reasons.map((reason) => {
        const on = reported.includes(reason);
        return (
          <button
            key={reason}
            type="button"
            aria-pressed={on}
            disabled={report.isPending}
            onClick={() => report.mutate({ questionId: question.id, reason, on: !on })}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${
              on
                ? 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'border-kiwi-border text-kiwi-muted hover:bg-kiwi-hover'
            }`}
          >
            {t(on ? `report.${reason}.on` : `report.${reason}`)}
          </button>
        );
      })}
    </div>
  );
}
