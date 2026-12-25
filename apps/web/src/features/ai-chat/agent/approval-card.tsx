import type { ApprovalCard, MadeResult } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { EXAMS_PATH } from '../../online-tests/paths';
import { usePath } from '../../shell/route';
import { ChangeCard, PaperName } from './change-card';
import { dayLabel, describeChange, when } from './change-text';
import { skillIcon } from './skill-icon';
import { type CardState, useAgent } from './use-approvals';

/** One line describing the change, from the card's own fields. */
export function describeCard(card: ApprovalCard): string {
  const change = describeChange(card);
  if (change) return change;
  if (card.tool === 'mcp_call') {
    return t('mcp.approval', {
      tool: card.mcp?.tool ?? card.name,
      server: card.mcp?.server ?? '',
      input: card.mcp?.input && card.mcp.input !== '{}' ? card.mcp.input : t('mcp.noInput'),
    });
  }
  if (card.tool === 'save_questions_as_test') {
    const count = card.chapters.reduce((n, c) => n + c.count, 0);
    return t('agentFiles.approval', { name: card.name, count });
  }
  if (card.tool === 'create_class_test') {
    const count = card.chapters.reduce((n, c) => n + c.count, 0);
    const chapters = card.chapters.map((c) => `${c.name} (${c.count})`).join(', ');
    const line = t('agent.approval.createTest', { name: card.name, count, chapters });
    return card.mix ? `${line} ${t('agent.approval.mix', card.mix)}` : line;
  }
  if (card.tool === 'schedule_class_test') {
    const line = t('skills.approval.schedule', {
      name: card.name,
      day: dayLabel(card.scheduledOn ?? ''),
    });
    return card.classes.length
      ? `${line} ${t('skills.approval.forClasses', { classes: card.classes.join(', ') })}`
      : line;
  }
  return t('agent.approval.publish', {
    name: card.name,
    classes: card.classes.length ? card.classes.join(', ') : t('agent.approval.anyClass'),
    opens: card.opensAt ? when(card.opensAt) : '',
    closes: card.closesAt ? when(card.closesAt) : '',
    minutes: card.durationMinutes ?? '',
  });
}

const DARK =
  'rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-white text-xs hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900';
const LIGHT =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1.5 font-semibold text-kiwi-text-2 text-xs hover:bg-kiwi-hover disabled:opacity-50';

/**
 * Approval cards for the assistant's changes, as in the old app: the assistant
 * cannot make a test or publish an exam by itself; it runs only when the
 * teacher presses Approve here.
 */
export function ApprovalCards({ cards }: { cards: ApprovalCard[] }) {
  const agent = useAgent();
  if (!agent || cards.length === 0) return null;
  return (
    <div className="mt-1 grid gap-2">
      {cards.map((card) => {
        const state: CardState | undefined = agent.cards[card.key];
        const expired = !state && card.expiresAt * 1000 < Date.now();
        // A paper from the bank is made without asking again (conversation.tsx).
        const paper = card.tool === 'create_class_test';
        return (
          <div key={card.key} className="grid gap-2">
            <section
              aria-label={t(paper ? 'agent.paper.title' : 'agent.approval.title')}
              className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-[12.5px] text-zinc-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-kiwi-text"
            >
              <p className="font-semibold text-zinc-900 dark:text-kiwi-text">
                {t(paper ? 'agent.paper.title' : 'agent.approval.title')}
              </p>
              <p className="mt-0.5">{describeCard(card)}</p>
              {state?.status === 'approved' ? (
                <p className="mt-1.5 font-semibold text-emerald-700 text-xs dark:text-emerald-400">
                  {t(paper ? 'agent.paper.made' : 'agent.approved')}
                </p>
              ) : state?.status === 'cancelled' ? (
                <p className="mt-1.5 font-semibold text-kiwi-muted text-xs">
                  {t('agent.cancelled')}
                </p>
              ) : expired ? (
                <p className="mt-1.5 font-semibold text-kiwi-muted text-xs">
                  {t('error.approval_expired')}
                </p>
              ) : (
                <>
                  {state?.status === 'failed' && (
                    <p role="alert" className="mt-1.5 font-semibold text-rose-700 text-xs">
                      {state.message}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={state?.status === 'working'}
                      onClick={() => agent.approve(card)}
                      className={DARK}
                    >
                      {state?.status === 'working'
                        ? t(paper ? 'agent.paper.making' : 'agent.approving')
                        : t(paper ? 'agent.paper.make' : 'agent.approve')}
                    </button>
                    <button
                      type="button"
                      disabled={state?.status === 'working'}
                      onClick={() => agent.cancel(card)}
                      className={LIGHT}
                    >
                      {t('common.cancel')}
                    </button>
                    {card.draftId && agent.wide && (
                      <button
                        type="button"
                        onClick={() => agent.openDraft(card.draftId ?? '')}
                        className={LIGHT}
                      >
                        {t('agentFiles.showDraft')}
                      </button>
                    )}
                    <span className="text-[10.5px] text-kiwi-muted">
                      {t('agent.approval.expires', { time: when(card.expiresAt) })}
                    </span>
                  </div>
                </>
              )}
            </section>
            {state?.status === 'approved' && state.result && <MadeCard result={state.result} />}
          </div>
        );
      })}
    </div>
  );
}

/** What an approved card made: a test to show in the Paper pane (or open), or an exam. */
export function MadeCard({ result }: { result: MadeResult }) {
  const agent = useAgent();
  const [, navigate] = usePath();
  if (result.kind === 'change') return <ChangeCard result={result} />;
  if (result.kind === 'mcp_result') {
    return (
      <div className="grid w-full max-w-md gap-1 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5">
        <span className="font-semibold text-[12px] text-kiwi-text">
          {t(result.isError ? 'mcp.resultError' : 'mcp.result', {
            tool: result.tool,
            server: result.server,
          })}
        </span>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] text-kiwi-text-2">
          {result.text || t('mcp.emptyResult')}
        </pre>
      </div>
    );
  }
  return (
    <div className="flex w-full max-w-md flex-wrap items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5">
      <img
        src={skillIcon(result.kind === 'scheduled_test' ? 'calendar' : 'paper')}
        alt=""
        className="size-9 shrink-0 rounded-[9px]"
      />
      <span className="grid min-w-0 flex-1">
        {result.kind === 'class_test' && agent?.wide ? (
          <PaperName name={result.name} onOpen={() => agent.openTest(result.testId)} />
        ) : (
          <span className="truncate font-semibold text-[13px] text-kiwi-text">{result.name}</span>
        )}
        <span className="text-[11px] text-kiwi-muted">
          {result.kind === 'class_test'
            ? t('agent.madeTest', { count: result.questionCount })
            : result.kind === 'scheduled_test'
              ? t('skills.madeScheduled', { day: dayLabel(result.scheduledOn) })
              : t('agent.madeExam', { code: result.code })}
          {result.kind === 'class_test' && result.fresh && ` · ${t('usage.madeFresh')}`}
        </span>
        {result.kind === 'class_test' && Boolean(result.short) && (
          <span className="text-[11px] text-amber-700 dark:text-amber-300">
            {t(result.fresh ? 'usage.shortFresh' : 'usage.short', {
              count: result.short ?? 0,
              switch: t('usage.fresh'),
            })}
          </span>
        )}
      </span>
      {result.kind === 'scheduled_test' ? (
        <button type="button" onClick={() => agent?.openCalendar()} className={DARK}>
          {t('skills.showCalendar')}
        </button>
      ) : result.kind === 'class_test' ? (
        // On a wide screen the paper is already open beside the chat.
        !agent?.wide && (
          <button type="button" onClick={() => agent?.openTest(result.testId)} className={DARK}>
            {t('agent.openTest')}
          </button>
        )
      ) : (
        <button type="button" onClick={() => navigate(EXAMS_PATH)} className={DARK}>
          {t('agent.openExams')}
        </button>
      )}
    </div>
  );
}
