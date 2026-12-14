import { PanelRightClose, Pause, Play } from 'lucide-react';
import { type CSSProperties, type ReactNode, useMemo, useRef } from 'react';
import './hero-editor.css';
import { HeroChat, HeroSidebar } from './HeroEditorChat';
import { FlashcardsArtifact, MindMapArtifact, SlidesArtifact } from './HeroMadeArtifacts';
import { AnswerKeyArtifact, McqPaperArtifact, WrittenPaperArtifact } from './HeroPaperArtifacts';
import { CalendarArtifact, LessonPlanArtifact, SavedArtifact } from './HeroPlanArtifacts';
import { skillIcon } from './heroBits';
import { type ArtifactId, heroScenes, PANE_TABS, SCENE_MS } from './heroScenes';
import { useHeroAutoplay } from './useHeroAutoplay';

function Artifact({ id }: { id: ArtifactId }): ReactNode {
  switch (id) {
    case 'mcq':
      return <McqPaperArtifact />;
    case 'answerKey':
      return <AnswerKeyArtifact />;
    case 'written':
      return <WrittenPaperArtifact />;
    case 'slides':
      return <SlidesArtifact />;
    case 'mindmap':
      return <MindMapArtifact />;
    case 'flashcards':
      return <FlashcardsArtifact />;
    case 'lesson':
      return <LessonPlanArtifact />;
    case 'calendar':
      return <CalendarArtifact />;
    case 'saved':
      return <SavedArtifact />;
  }
}

/**
 * The home page's preview of the app's AI chat (apps/web ai-chat): the
 * sidebar, the chat and the right panel with its tabs, playing one request
 * for each thing the chat makes. The tabs jump to that example and stop the
 * loop; everything else is a picture of the app, hidden from screen readers.
 */
export default function HeroEditor() {
  const root = useRef<HTMLDivElement>(null);
  const scenes = useMemo(() => heroScenes(), []);
  const play = useHeroAutoplay(root, scenes.length, SCENE_MS);
  const scene = scenes[play.index] ?? scenes[0];
  if (!scene) return null;
  // The first scene shows still until the loop moves; after that each one arrives over the last.
  const animate = !play.reduced && play.moved;
  const previous = animate
    ? (scenes[(play.index + scenes.length - 1) % scenes.length] ?? null)
    : play.index > 0
      ? (scenes[play.index - 1] ?? null)
      : null;

  return (
    <div
      ref={root}
      className="he-root overflow-hidden rounded-[22px] border border-zinc-300/80 bg-white shadow-[0_22px_70px_rgba(6,63,64,0.13)]"
    >
      <p className="sr-only">
        A preview of the KiwiTeach AI chat. A teacher asks in the chat and what it makes opens in
        the panel beside it: NEET question papers with answer keys saved as class tests, written
        papers, slides, mind maps, flash cards, lesson plans, the school calendar and saved work.
      </p>
      <div className="flex h-10 items-center gap-2 border-zinc-200 border-b bg-zinc-50 px-3">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span
          aria-hidden="true"
          className="mx-auto w-full max-w-[22rem] truncate rounded-md border border-zinc-200 bg-white px-3 py-1 text-center text-[11px] text-zinc-500"
        >
          kiwiteach.com/app/ai-chat
        </span>
        {!play.reduced && (
          <button
            type="button"
            onClick={play.toggle}
            aria-label={play.running ? 'Pause the preview' : 'Play the preview'}
            className="flex h-6 shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            {play.running ? (
              <Pause aria-hidden="true" className="size-3" />
            ) : (
              <Play aria-hidden="true" className="size-3" />
            )}
            <span className="max-sm:hidden">{play.running ? 'Pause' : 'Play'}</span>
          </button>
        )}
      </div>

      <div className="flex flex-col bg-zinc-100 md:h-[540px] md:flex-row lg:h-[620px]">
        <HeroSidebar />
        <HeroChat scene={scene} previous={previous} animate={animate} />

        <div className="flex h-[480px] min-h-0 min-w-0 flex-none flex-col md:h-full md:flex-1">
          <div className="flex shrink-0 items-start gap-1 border-zinc-200 border-b px-2 py-1.5 sm:px-3">
            <ul
              aria-label="What KiwiTeach makes"
              className="@container grid min-w-0 flex-1 grid-cols-4 gap-0.5 @min-[27rem]:grid-cols-8"
            >
              {PANE_TABS.map((tab) => {
                const active = tab.id === scene.tab;
                const first = scenes.findIndex((s) => s.tab === tab.id);
                return (
                  <li key={tab.id} className="min-w-0">
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`${tab.label}: ${tab.hint}`}
                      title={tab.hint}
                      onClick={() => play.pick(first)}
                      className={`group relative flex w-full min-w-0 flex-col items-center gap-0.5 rounded-lg px-0.5 py-1 transition focus-visible:outline-2 focus-visible:outline-indigo-500 ${active ? 'bg-zinc-200/70 shadow-sm ring-1 ring-zinc-300/80' : 'hover:bg-zinc-200/40'}`}
                    >
                      <span
                        className={`flex size-6 items-center justify-center overflow-hidden rounded-[7px] ring-1 ${active ? 'shadow-sm ring-zinc-300' : 'ring-zinc-200/70'}`}
                      >
                        <img
                          src={skillIcon(tab.icon)}
                          alt=""
                          width={24}
                          height={24}
                          className="size-6 object-cover"
                        />
                      </span>
                      <span
                        className={`w-full truncate text-center text-[9px] leading-none font-semibold tracking-tight ${active ? 'text-zinc-900' : 'text-zinc-500 group-hover:text-zinc-900'}`}
                      >
                        {tab.label}
                      </span>
                      {active && play.playing && (
                        <span
                          key={play.index}
                          aria-hidden="true"
                          className="he-progress absolute inset-x-1.5 -bottom-[5px] h-[2px] rounded-full bg-indigo-500"
                          style={{ '--ms': `${SCENE_MS}ms` } as CSSProperties}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <span
              aria-hidden="true"
              className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-white lg:flex"
            >
              <PanelRightClose className="size-4" />
            </span>
          </div>
          <div aria-hidden="true" className="relative min-h-0 flex-1 overflow-hidden">
            {animate && previous && previous.artifact !== scene.artifact && (
              <div
                key={`prev-${previous.artifact}`}
                className="he-still absolute inset-0 p-3 sm:p-4"
              >
                <Artifact id={previous.artifact} />
              </div>
            )}
            <div
              key={scene.artifact}
              className={`absolute inset-0 bg-zinc-100 p-3 sm:p-4 ${animate ? 'he-pop' : 'he-still'}`}
            >
              <Artifact id={scene.artifact} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
