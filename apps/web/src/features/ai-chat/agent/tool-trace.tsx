import type { ChatEvent, StepHint, ToolStep } from '@kiwiteach/shared';
import { useState } from 'react';
import { errorMessage, type MessageKey, t } from '../../../i18n';
import { en } from '../../../i18n/en';
import { GLYPHS, Glyph } from './glyphs';

/** A tool step as shown: the step, and whether it is still running. */
export interface ShownStep {
  step: ToolStep;
  running: boolean;
  /** What the call asked for, while it runs ("Picking 10 questions"). */
  hint?: StepHint | null;
}

const Spinner = ({ className = '' }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={`size-3 shrink-0 animate-spin rounded-full border-[1.5px] border-kiwi-border-strong border-t-kiwi-text-2 ${className}`}
  />
);

export const toolLabel = (name: ToolStep['name']) => t(`agentTool.${name}`);

/** Why a step failed, in a few words: a step reason, an API error message, or a plain "failed". */
export function stepReason(code: string | null | undefined): string {
  const key = `agent.stepError.${code ?? ''}`;
  if (code && key in en) return en[key as MessageKey];
  return (code && errorMessage(code)) || t('agent.step.failed');
}

/** A step's label: with a count while it runs, when the tool has one ("Picking 10 questions"). */
export function stepLabel({ step, running, hint }: ShownStep): string {
  const key = `agentStep.${step.name}`;
  if (running && hint?.count && key in en) return t(key as MessageKey, { count: hint.count });
  return toolLabel(step.name);
}

/** The steps after a step event: a new running row, or the row it updates. */
export function withStep(
  shown: ShownStep[],
  e: Extract<ChatEvent, { type: 'step' | 'step_done' }>,
): ShownStep[] {
  const before = shown.find((s) => s.step.id === e.step.id);
  // Older servers ended a step with a step event that is not running.
  const running = e.type === 'step' && e.running;
  const next: ShownStep = {
    step: e.step,
    running,
    hint: e.type === 'step' && e.hint !== undefined ? e.hint : before?.hint,
  };
  return before ? shown.map((s) => (s === before ? next : s)) : [...shown, next];
}

/** The status line for a status event: the running step's label while a tool runs. */
export function stepStatus(e: Extract<ChatEvent, { type: 'status' }>, shown: ShownStep[]): string {
  if (e.stage === 'tool' && e.tool) {
    const step = shown.findLast((s) => s.running && s.step.name === e.tool);
    return t('agent.status.tool', { label: step ? stepLabel(step) : toolLabel(e.tool) });
  }
  return t(e.stage === 'writing' ? 'agent.status.writing' : 'agent.status.thinking');
}

/**
 * The assistant's tool steps, as the old School Agent showed them: a
 * "Running tools" / "Ran 3 tools" line that opens into one compact row per
 * tool, with a spinner, a tick or a cross.
 */
export function ToolTrace({ steps, working }: { steps: ShownStep[]; working: boolean }) {
  const [open, setOpen] = useState<boolean | null>(null);
  if (steps.length === 0) return null;
  const expanded = open ?? working;
  const label = working
    ? t('agent.steps.running')
    : steps.length === 1
      ? t('agent.steps.one')
      : t('agent.steps.many', { count: steps.length });
  return (
    <div className="flex w-full min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen(!expanded)}
        className="-mx-1.5 flex w-fit max-w-full items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-kiwi-hover"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <path
            d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"
            fill={working ? 'var(--kiwi-text-secondary)' : 'var(--kiwi-text-muted)'}
          />
        </svg>
        <span
          className={`truncate font-medium text-[12.5px] ${working ? 'kiwi-shimmer bg-clip-text text-transparent' : 'text-kiwi-text-2'}`}
        >
          {label}
        </span>
        <span
          className="shrink-0 text-kiwi-muted transition-transform duration-300"
          style={{ transform: expanded ? 'rotate(180deg)' : 'none' }}
        >
          <Glyph size={13}>{GLYPHS.chevron}</Glyph>
        </span>
      </button>
      {expanded && (
        <ol className="relative mt-0.5 ml-[5px] flex flex-col gap-0.5 border-kiwi-border border-l py-0.5 pl-3">
          {steps.map((shown, i) => {
            const { step, running } = shown;
            const failed = !running && !step.ok;
            const secondary = [
              running ? (shown.hint?.detail ?? null) : step.detail,
              step.count !== null && !failed ? t('agent.step.found', { count: step.count }) : null,
              failed ? stepReason(step.error) : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <li
                key={step.id}
                className="kiwi-fade-up flex min-h-6 min-w-0 items-center gap-2 rounded-md px-1.5 py-0.5"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <span
                  className={`shrink-0 font-medium text-[12px] ${!running && !step.ok ? 'text-kiwi-danger' : 'text-kiwi-text'}`}
                >
                  {stepLabel(shown)}
                </span>
                {secondary && (
                  <span
                    title={secondary}
                    className={`min-w-0 truncate text-[11px] ${failed ? 'text-kiwi-danger' : 'text-kiwi-muted'}`}
                  >
                    {secondary}
                  </span>
                )}
                {running ? (
                  <Spinner className="ml-auto" />
                ) : step.ok ? (
                  <span className="ml-auto shrink-0 text-kiwi-muted">
                    <Glyph size={13}>{GLYPHS.check}</Glyph>
                  </span>
                ) : (
                  <span
                    role="img"
                    aria-label={t('agent.step.failed')}
                    title={t('agent.step.failed')}
                    className="ml-auto shrink-0 text-kiwi-danger"
                  >
                    <Glyph size={13}>{GLYPHS.x}</Glyph>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** The line under the steps while the assistant works: what it is doing now. */
export function StatusLine({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-[12px] text-kiwi-muted">
      <Spinner />
      <span className="kiwi-shimmer bg-clip-text text-transparent">{text}</span>
    </p>
  );
}
