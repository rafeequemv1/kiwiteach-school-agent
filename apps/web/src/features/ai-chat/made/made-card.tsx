import { createContext, useContext } from 'react';
import { t } from '../../../i18n';
import { skillIcon } from '../agent/right-pane';
import { MindMap } from './mind-map';
import { parseMindMap, parseSlides } from './parse';
import { SlideDeck } from './slide-deck';

export type MadeKind = 'slides' | 'mindmap';

/** Set by the chat screen: opens a deck or map in the side panel instead of drawing it in the chat. */
export const OpenMadeContext = createContext<((kind: MadeKind, source: string) => void) | null>(
  null,
);

/** A slide deck or mind map in an answer: a card that opens it in the panel, or the full thing. */
export function Made({ kind, source }: { kind: MadeKind; source: string }) {
  const open = useContext(OpenMadeContext);
  if (!open) return kind === 'slides' ? <SlideDeck source={source} /> : <MindMap source={source} />;
  const slides = kind === 'slides' ? parseSlides(source) : [];
  const title =
    kind === 'slides' ? (slides[0]?.title ?? t('made.slides')) : (parseMindMap(source)?.text ?? '');
  return (
    <button
      type="button"
      onClick={() => open(kind, source)}
      className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5 text-left transition hover:border-kiwi-border-strong hover:bg-kiwi-hover"
    >
      <img
        src={skillIcon(kind === 'slides' ? 'presentation' : 'mindmap')}
        alt=""
        className="size-9 shrink-0 rounded-[9px]"
      />
      <span className="grid min-w-0 flex-1">
        <span className="truncate font-semibold text-[13px] text-kiwi-text">{title}</span>
        <span className="text-[11px] text-kiwi-muted">
          {kind === 'slides'
            ? t('agent.madeSlides', { count: slides.length })
            : t('agent.madeMindmap')}
          {' · '}
          {t('agent.openInPane')}
        </span>
      </span>
    </button>
  );
}

/** The last ```slides and ```mindmap blocks in the chat's answers, newest wins. */
export function latestMade(answers: string[]): Record<MadeKind, string | null> {
  const found: Record<MadeKind, string | null> = { slides: null, mindmap: null };
  // Models sometimes write ```Slides, ```slide or ```mind-map: accept those too.
  const fence = /```(slides?|mind[-_ ]?map)[^\n]*\n([\s\S]*?)(?:```|$)/gi;
  for (const text of answers) {
    for (const m of text.matchAll(fence)) {
      found[m[1]?.toLowerCase().startsWith('slide') ? 'slides' : 'mindmap'] = m[2] ?? '';
    }
  }
  return found;
}
