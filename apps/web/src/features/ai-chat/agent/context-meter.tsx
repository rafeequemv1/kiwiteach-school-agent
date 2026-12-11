import { useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';

/** The model's context window, and the turns the API sends with each question (HISTORY_TURNS). */
const WINDOW_TOKENS = 131_072;
const HISTORY_TURNS = 16;
const SYSTEM_TOKENS = 3200;
const CHARS_PER_TOKEN = 4;

export interface ContextUsage {
  percent: number;
  used: number;
  slices: { id: string; label: string; tokens: number; color: string }[];
  sent: number;
  total: number;
}

const tokens = (text: string) =>
  text ? Math.max(1, Math.round(text.length / CHARS_PER_TOKEN)) : 0;
const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

/** A rough guess (about four characters a token) at what the next question sends. */
export function estimateUsage(input: {
  messages: { content: string }[];
  draft: string;
  personalTokens: number;
}): ContextUsage {
  const sent = input.messages.slice(-HISTORY_TURNS);
  const chat = tokens(sent.map((m) => m.content).join('\n')) + tokens(input.draft);
  const slices = [
    { id: 'system', label: t('agent.meterSystem'), tokens: SYSTEM_TOKENS, color: '#94a3b8' },
    {
      id: 'skills',
      label: t('agent.meterSkills'),
      tokens: input.personalTokens,
      color: '#f59e0b',
    },
    { id: 'chat', label: t('agent.meterChat'), tokens: chat, color: '#f87171' },
  ];
  const used = slices.reduce((sum, s) => sum + s.tokens, 0);
  const percent = Math.min(100, Math.round((used / WINDOW_TOKENS) * 1000) / 10);
  return { percent, used, slices, sent: sent.length, total: input.messages.length };
}

function Donut({ percent }: { percent: number }) {
  const r = 7.2;
  const c = 2 * Math.PI * r;
  const used = Math.max(0.04, Math.min(1, percent / 100)) * c;
  const tone = percent >= 85 ? '#e11d48' : percent >= 60 ? '#d97706' : '#059669';
  return (
    <svg width={22} height={22} viewBox="0 0 22 22" aria-hidden="true">
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        className="text-slate-200 dark:text-white/15"
      />
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        stroke={tone}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray={`${used} ${c}`}
        transform="rotate(-90 11 11)"
      />
    </svg>
  );
}

/** The small ring under the composer: how full the chat's context is, with a breakdown on click. */
export function ContextMeter({
  usage,
  placement,
}: {
  usage: ContextUsage;
  placement: 'above' | 'below';
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const total = Math.max(1, usage.used);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t('agent.meter', { percent: usage.percent })}
        className="inline-flex items-center gap-1 rounded-full border border-kiwi-border bg-kiwi-surface px-1 py-0.5 font-medium text-[10px] text-kiwi-text-2 hover:bg-kiwi-hover"
      >
        <Donut percent={usage.percent} />
        <span className="pr-1 tabular-nums">{usage.percent}%</span>
      </button>
      {open && (
        <div
          className={`absolute left-1/2 z-40 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-kiwi-border bg-kiwi-surface p-3 text-left shadow-lg ${placement === 'above' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-[12px] text-kiwi-text">{t('agent.meterTitle')}</p>
              <p className="text-[11px] text-kiwi-muted">
                {t('agent.meterFull', { percent: usage.percent })}
              </p>
            </div>
            <p className="text-[11px] text-kiwi-text-2 tabular-nums">
              ~{fmt(usage.used)} / {fmt(WINDOW_TOKENS)}
            </p>
          </div>
          <div className="mb-2 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            {usage.slices.map((s) => (
              <span
                key={s.id}
                style={{
                  width: `${Math.max(1.2, (s.tokens / total) * 100)}%`,
                  background: s.color,
                }}
              />
            ))}
          </div>
          <ul className="grid gap-1">
            {usage.slices.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-kiwi-text">
                  <span className="size-2 shrink-0 rounded-sm" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="text-kiwi-muted tabular-nums">{fmt(s.tokens)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-kiwi-muted leading-snug">
            {t('agent.meterNote', { sent: usage.sent, total: usage.total })}
          </p>
        </div>
      )}
    </div>
  );
}
