import type { ApprovalCard } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { Button } from '../../../ui';
import { useAgent } from '../agent/use-approvals';
import { PaperSkeleton } from './paper-skeleton';

/** A paper being made from the question bank: its name and subjects at once, then its pages fill. */
export function PaneMaking({ card }: { card: ApprovalCard }) {
  const agent = useAgent();
  const state = agent?.cards[card.key];
  const count = card.chapters.reduce((n, c) => n + c.count, 0);
  return (
    <section className="mx-auto grid w-full min-w-0 gap-3">
      <div className="grid min-w-0">
        <h2 className="truncate font-semibold text-[14px]">{card.name}</h2>
        <p className="text-[11px] text-kiwi-muted">
          {card.chapters.map((c) => `${c.name} (${c.count})`).join(', ')}
        </p>
      </div>
      {state?.status === 'failed' ? (
        <div role="alert" className="grid justify-items-start gap-2 text-sm">
          <p>{state.message}</p>
          <Button onClick={() => agent?.approve(card)}>{t('common.retry')}</Button>
        </div>
      ) : (
        <PaperSkeleton label={t('agent.paper.filling', { count })} />
      )}
    </section>
  );
}
