import type { DraftedQuestion, QuestionDraftResponse } from '@kiwiteach/shared';
import { Library, Sparkles } from 'lucide-react';
import type * as z from 'zod';
import { t } from '../../../i18n';

type Draft = z.infer<typeof QuestionDraftResponse>['draft'];

/** A chapter draft's progress while the AI writes it, or why it stopped. */
export function ForgeStatus({ draft }: { draft: Draft }) {
  const written = draft.questions.filter((q) => !q.bankQuestionId).length;
  if (draft.status === 'generating') {
    return (
      <p role="status" className="flex items-center gap-2 text-[12px] text-kiwi-muted">
        <Sparkles aria-hidden="true" className="size-4 animate-pulse text-brand-500" />
        {t('forge.paneWriting', { count: written, target: draft.target ?? written })}
      </p>
    );
  }
  if (draft.status === 'failed' || draft.error) {
    return (
      <p role="alert" className="text-[12px] text-rose-600">
        {draft.error ?? t('forge.failed')}
      </p>
    );
  }
  return null;
}

/** Whether a drafted question was written by AI or comes from the bank, and its passage. */
export function DraftBadge({ question }: { question: DraftedQuestion }) {
  const bank = Boolean(question.bankQuestionId);
  const Icon = bank ? Library : Sparkles;
  return (
    <div className="grid gap-0.5">
      <span
        className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[10.5px] ${
          bank
            ? 'bg-kiwi-hover text-kiwi-text-2'
            : 'bg-brand-500/10 text-brand-700 dark:text-brand-300'
        }`}
      >
        <Icon aria-hidden="true" className="size-3" />
        {t(bank ? 'forge.bank' : 'forge.ai')}
      </span>
      {question.passage && (
        <span className="text-[11px] text-kiwi-muted italic">
          {t('forge.passage', { text: question.passage })}
        </span>
      )}
    </div>
  );
}
