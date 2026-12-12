import { createContext, useContext } from 'react';
import { t } from '../../../i18n';
import { skillIcon } from '../agent/skill-icon';
import { DescriptivePaper } from './descriptive-paper';
import { FlashcardDeck } from './flashcard-deck';
import { LessonPlanView } from './lesson-plan';
import type { MadeKind } from './made-kinds';
import { MindMap } from './mind-map';
import { parseMindMap, parseSlides } from './parse';
import { parseDescriptive, parseFlashcards, parseLessonPlan } from './parse-skills';
import { SlideDeck } from './slide-deck';
import { withContents } from './slide-layout';

export { latestMade, type MadeKind } from './made-kinds';

/** Set by the chat screen: opens a made block in the side panel instead of drawing it in the chat. */
export const OpenMadeContext = createContext<((kind: MadeKind, source: string) => void) | null>(
  null,
);

/** The full view of a made block, in the panel (or in the chat on small screens). */
export function MadeView({ kind, source }: { kind: MadeKind; source: string }) {
  switch (kind) {
    case 'slides':
      return <SlideDeck source={source} />;
    case 'mindmap':
      return <MindMap source={source} />;
    case 'flashcards':
      return <FlashcardDeck source={source} />;
    case 'lessonplan':
      return <LessonPlanView source={source} />;
    case 'descriptive':
      return <DescriptivePaper source={source} />;
  }
}

/** The old app's skill icon for each kind (public/skill-icons). */
export const MADE_ICON: Record<MadeKind, string> = {
  slides: 'presentation',
  mindmap: 'mindmap',
  flashcards: 'flashcards',
  lessonplan: 'lessonplan',
  descriptive: 'descriptive',
};

/** The card's title and one-line summary, from the block itself. */
function summary(kind: MadeKind, source: string): { title: string; line: string } {
  switch (kind) {
    case 'slides': {
      const slides = parseSlides(source);
      return {
        title: slides[0]?.title ?? t('made.slides'),
        line: t('agent.madeSlides', { count: withContents(slides).length }),
      };
    }
    case 'mindmap':
      return { title: parseMindMap(source)?.text ?? '', line: t('agent.madeMindmap') };
    case 'flashcards': {
      const deck = parseFlashcards(source);
      return {
        title: deck.title || t('skills.flashcards'),
        line: t('skills.cardCount', { count: deck.cards.length }),
      };
    }
    case 'lessonplan': {
      const plan = parseLessonPlan(source);
      return {
        title: plan.title || t('skills.lessonplan'),
        line: plan.duration
          ? t('skills.madeLesson', { minutes: plan.duration })
          : t('skills.lessonplan'),
      };
    }
    case 'descriptive': {
      const paper = parseDescriptive(source);
      const count = paper.sections.reduce((n, s) => n + s.questions.length, 0);
      return {
        title: paper.title || t('skills.descriptive'),
        line: t('skills.madePaper', { count, marks: paper.totalMarks }),
      };
    }
  }
}

/** A made block in an answer: a card that opens it in the panel, or the full thing. */
export function Made({ kind, source }: { kind: MadeKind; source: string }) {
  const open = useContext(OpenMadeContext);
  if (!open) return <MadeView kind={kind} source={source} />;
  const { title, line } = summary(kind, source);
  return (
    <button
      type="button"
      onClick={() => open(kind, source)}
      className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5 text-left transition hover:border-kiwi-border-strong hover:bg-kiwi-hover"
    >
      <img src={skillIcon(MADE_ICON[kind])} alt="" className="size-9 shrink-0 rounded-[9px]" />
      <span className="grid min-w-0 flex-1">
        <span className="truncate font-semibold text-[13px] text-kiwi-text">{title}</span>
        <span className="text-[11px] text-kiwi-muted">
          {line}
          {' · '}
          {t('agent.openInPane')}
        </span>
      </span>
    </button>
  );
}
