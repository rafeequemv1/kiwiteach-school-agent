import type { WrittenTestQuestion } from '@kiwiteach/shared';
import { PenLine } from 'lucide-react';
import { t } from '../../i18n';
import { PaperRich } from '../ai-chat/made/paper-rich';

/** "Written" beside a written test's name: short and long answers, marked by hand. */
export function WrittenBadge() {
  return (
    <span
      title={t('written.badgeHint')}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-[11px] text-amber-900"
    >
      <PenLine aria-hidden="true" className="size-3" />
      {t('written.badge')}
    </span>
  );
}

/**
 * A written test's questions on its page: section headings, each question
 * with its marks, and the marking scheme when answers are shown.
 */
export function WrittenQuestionList({
  questions,
  subject,
  answers,
}: {
  questions: readonly WrittenTestQuestion[];
  subject: string | null;
  answers: boolean;
}) {
  let section: string | null = null;
  return (
    <div className="grid gap-3">
      <p className="text-kiwi-muted text-xs">
        {subject && `${t('written.subject', { value: subject })} · `}
        {t('written.handMarked')}
      </p>
      <ol aria-label={t('written.questions')} className="grid gap-3">
        {questions.map((q, i) => {
          const heading = q.section && q.section !== section ? q.section : null;
          section = q.section;
          return (
            <li key={q.id} className="grid gap-2">
              {heading && (
                <h2 className="border-kiwi-border border-b pb-1 font-semibold text-kiwi-muted text-xs uppercase tracking-wide">
                  {heading}
                </h2>
              )}
              <div className="grid gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface p-4">
                <div className="flex items-start gap-2 text-sm">
                  <span className="font-semibold tabular-nums">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <PaperRich text={q.text} />
                  </div>
                  {q.marks !== null && (
                    <span className="shrink-0 font-semibold tabular-nums">
                      {t('written.marks', { n: q.marks })}
                    </span>
                  )}
                </div>
                {answers && (
                  <div className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-950 text-sm">
                    <p className="mb-1 font-semibold text-[11px] uppercase tracking-wide">
                      {t('written.scheme')}
                    </p>
                    {q.answer ? <PaperRich text={q.answer} /> : t('written.noScheme')}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
