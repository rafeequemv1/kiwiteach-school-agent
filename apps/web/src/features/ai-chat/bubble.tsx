import type { ApprovalCard, ChartSpec, MadeResult } from '@kiwiteach/shared';
import { memo } from 'react';
import { t } from '../../i18n';
import { ApprovalCards } from './agent/approval-card';
import { CalendarCard } from './agent/calendar-card';
import { GLYPHS, Glyph } from './agent/glyphs';
import { suggestionsFor } from './agent/suggestions';
import { type ShownStep, StatusLine, ToolTrace } from './agent/tool-trace';
import { type CardState, useAgent } from './agent/use-approvals';
import { ChatMarkdown } from './chat-markdown';
import { ChartBlock } from './made/chart-block';
import type { Msg } from './messages';

/** The answer being made: its live steps, cards and status line. */
export interface Live {
  steps: ShownStep[];
  cards: ApprovalCard[];
  status: string | null;
  charts: ChartSpec[];
}

/** Memoised so a streaming answer re-renders only the live bubble, not every past one. */
export const Bubble = memo(function Bubble({
  msg,
  live,
  last = false,
}: {
  msg: Msg;
  live?: Live;
  /** The latest answer: gets the suggestion chips. */
  last?: boolean;
}) {
  if (msg.role === 'user') {
    return (
      <div className="ml-8 whitespace-pre-wrap rounded-2xl rounded-br-md bg-kiwi-chat-user px-3.5 py-2.5 text-[12px] text-kiwi-text leading-relaxed sm:text-[13px]">
        <span className="sr-only">{t('chat.you')}: </span>
        {msg.content}
        {(msg.meta?.files ?? []).length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {msg.meta?.files.map((f) => (
              <span
                key={f.id}
                className="inline-flex max-w-[14rem] items-center gap-1 truncate rounded-md bg-kiwi-surface px-1.5 py-0.5 text-[11px] text-kiwi-text-2"
              >
                <Glyph size={10}>{GLYPHS.clip}</Glyph>
                {f.name}
              </span>
            ))}
          </span>
        )}
      </div>
    );
  }
  const working = live !== undefined;
  const steps: ShownStep[] =
    live?.steps ?? (msg.meta?.steps ?? []).map((step) => ({ step, running: false }));
  const cards = live?.cards ?? msg.meta?.approvals ?? [];
  const charts = live?.charts ?? msg.meta?.charts ?? [];
  return (
    <>
      <div className="mr-2 grid min-w-0 gap-1 rounded-2xl rounded-bl-md bg-kiwi-chat-assistant px-3.5 py-2.5 text-[12px] text-kiwi-text leading-relaxed sm:mr-3 sm:text-[13px]">
        <span className="sr-only">{t('chat.assistant')}:</span>
        <ToolTrace steps={steps} working={working && !msg.content} />
        {msg.content ? (
          <ChatMarkdown text={msg.content} />
        ) : working && (steps.length > 0 || live?.status) ? (
          <StatusLine text={live?.status ?? t('agent.status.thinking')} />
        ) : working ? (
          <p role="status" className="animate-pulse text-kiwi-muted">
            {t('chat.thinking')}
          </p>
        ) : null}
        {!working && steps.some((s) => s.step.ok && s.step.name === 'exam_calendar') && (
          <CalendarCard />
        )}
        {charts.map((chart, i) => (
          <ChartBlock key={`${chart.title}-${i}`} chart={chart} />
        ))}
        <ApprovalCards cards={cards} />
        {msg.stopped && <p className="text-kiwi-muted text-xs">{t('chat.stopped')}</p>}
      </div>
      {last && !working && <Chips msg={msg} />}
    </>
  );
});

function Chips({ msg }: { msg: Msg }) {
  const agent = useAgent();
  if (!agent || agent.busy) return null;
  const approvals = msg.meta?.approvals ?? [];
  const states = approvals.map((a) => agent.cards[a.key]);
  const made = states.flatMap((s: CardState | undefined) =>
    s?.status === 'approved' && s.result ? [s.result as MadeResult] : [],
  );
  const waiting = approvals.some(
    (a, i) => states[i] === undefined && a.expiresAt * 1000 > Date.now(),
  );
  const chips = suggestionsFor(msg.meta ?? null, made, waiting);
  if (chips.length === 0) return null;
  return (
    <ul aria-label={t('chips.label')} className="mr-2 flex flex-wrap gap-1.5 px-1">
      {chips.map((key) => (
        <li key={key}>
          <button
            type="button"
            onClick={() => agent.ask(t(key))}
            className="rounded-full border border-kiwi-border bg-kiwi-surface px-3 py-1 text-[11.5px] text-kiwi-text-2 transition hover:border-kiwi-border-strong hover:bg-kiwi-hover"
          >
            {t(key)}
          </button>
        </li>
      ))}
    </ul>
  );
}
