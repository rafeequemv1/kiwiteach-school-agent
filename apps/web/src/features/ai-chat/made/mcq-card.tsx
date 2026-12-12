import { createContext, useContext, useMemo } from 'react';
import { t } from '../../../i18n';
import { skillIcon } from '../agent/skill-icon';
import { McqPaperView } from './mcq-paper';
import { parseMcqPaper, questionCount } from './mcq-parse';

/** Set by the chat screen: opens an MCQ paper in the Paper tab instead of drawing it in the chat. */
export const OpenMcqContext = createContext<((source: string) => void) | null>(null);

/**
 * An MCQ paper in an answer: a small card ("MCQ paper · 10 questions · Open
 * in panel") that opens it in the Paper tab, or, on small screens without the
 * panel, the paper itself.
 */
export function McqMade({ source }: { source: string }) {
  const open = useContext(OpenMcqContext);
  const paper = useMemo(() => parseMcqPaper(source), [source]);
  if (!open) return <McqPaperView source={source} />;
  const count = questionCount(paper);
  return (
    <button
      type="button"
      onClick={() => open(source)}
      className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5 text-left transition hover:border-kiwi-border-strong hover:bg-kiwi-hover"
    >
      <img src={skillIcon('mcq')} alt="" className="size-9 shrink-0 rounded-[9px]" />
      <span className="grid min-w-0 flex-1">
        <span className="truncate font-semibold text-[13px] text-kiwi-text">
          {paper.title || t('mcq.title')}
        </span>
        <span className="text-[11px] text-kiwi-muted">
          {t('mcq.card', { count })}
          {' · '}
          {t('agent.openInPane')}
        </span>
      </span>
    </button>
  );
}
