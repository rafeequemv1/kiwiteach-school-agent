import type { LucideIcon } from 'lucide-react';
import { ClipboardCheck, Flag, Library, ListChecks, ListTodo, Wallet, Wrench } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { MessageKey } from '../../i18n';
import { t } from '../../i18n';
import { ContentTools } from '../question-bank/tools/content-tools';
import { FlagsPanel } from './flags-panel';
import { MyReviews } from './my-reviews';
import { ReviewApprovals } from './review-approvals';
import { ReviewQueue } from './review-queue';
import { ReviewerPay } from './reviewer-pay';

export type ReviewMode = 'queue' | 'mine' | 'approvals' | 'reports' | 'pay' | 'content' | 'browse';

const ICONS: Record<ReviewMode, LucideIcon> = {
  approvals: ClipboardCheck,
  reports: Flag,
  queue: ListTodo,
  mine: ListChecks,
  pay: Wallet,
  content: Wrench,
  browse: Library,
};

const ITEM =
  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-medium text-[12px] transition-colors';
const IDLE = 'text-kiwi-text-2 hover:bg-kiwi-hover hover:text-kiwi-text';
const ACTIVE = 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900';

/**
 * Question review for KiwiTeach staff, laid out like the old admin: a side
 * list grouped as the old sidebar (Curriculum: Review and Flags; the
 * reviewer's own queue; pay and content), the chosen page full-bleed beside it.
 */
export function ReviewWorkspace({
  operator,
  browse,
}: {
  operator: boolean;
  /** The school's bank, when this person also teaches. */
  browse: ReactNode | null;
}) {
  const groups: { title: MessageKey; items: ReviewMode[] }[] = [
    ...(operator
      ? [
          {
            title: 'reviewNav.curriculum' as const,
            items: ['approvals', 'reports'] as ReviewMode[],
          },
        ]
      : []),
    { title: 'reviewNav.work', items: ['queue', 'mine'] },
    ...(operator
      ? [{ title: 'reviewNav.manage' as const, items: ['pay', 'content'] as ReviewMode[] }]
      : []),
    ...(browse ? [{ title: 'reviewNav.bank' as const, items: ['browse'] as ReviewMode[] }] : []),
  ];
  const [mode, setMode] = useState<ReviewMode>(operator ? 'approvals' : 'queue');
  return (
    <div className="flex min-h-full min-w-0 flex-col md:flex-row">
      <nav
        aria-label={t('review.modes')}
        className="flex shrink-0 gap-3 overflow-x-auto border-kiwi-border border-b bg-kiwi-surface px-2 py-2 md:w-[200px] md:flex-col md:gap-2 md:overflow-visible md:border-r md:border-b-0 md:py-3"
      >
        {groups.map((g) => (
          <div key={g.title} className="flex shrink-0 gap-1 md:flex-col md:gap-px">
            <p className="hidden px-2 pb-0.5 font-semibold text-[8px] text-kiwi-faint uppercase tracking-wide md:block">
              {t(g.title)}
            </p>
            {g.items.map((m) => {
              const Icon = ICONS[m];
              return (
                <button
                  key={m}
                  type="button"
                  aria-current={mode === m ? 'page' : undefined}
                  onClick={() => setMode(m)}
                  className={`${ITEM} ${mode === m ? ACTIVE : IDLE} shrink-0 md:shrink`}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{t(`review.tab.${m}`)}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start">
        {mode === 'approvals' && <ReviewApprovals />}
        {mode === 'reports' && <FlagsPanel />}
        {mode === 'queue' && <ReviewQueue />}
        {mode === 'mine' && <MyReviews />}
        {mode === 'pay' && <ReviewerPay />}
        {mode === 'content' && <ContentTools />}
        {mode === 'browse' && browse}
      </div>
    </div>
  );
}
