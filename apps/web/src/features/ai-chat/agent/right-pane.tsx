import type { ApprovalCard } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { CalendarPane } from '../made/calendar-pane';
import { MADE_ICON, MadeView } from '../made/made-card';
import { MADE_KINDS, type MadeKind } from '../made/made-kinds';
import { McqPaperView } from '../made/mcq-paper';
import { PaneDraft } from '../made/pane-draft';
import { PaneMaking } from '../made/pane-making';
import { PaneTest } from '../made/pane-test';
import { PaperPanel } from '../made/paper-panel';
import { GLYPHS, Glyph } from './glyphs';
import { SavedPanel } from './saved-panel';
import { skillIcon } from './skill-icon';

export { skillIcon };

/** The panel's tabs: Paper, each kind of made block, the calendar and what was saved. */
export type PaneTab = 'paper' | MadeKind | 'calendar' | 'saved';

const STORE = 'kt.agent.rightPane';
const read = () => {
  try {
    return localStorage.getItem(STORE) === '1';
  } catch {
    return false;
  }
};

/** Whether the side panel is open (remembered on this device) and which tab it shows. */
export function usePane() {
  const [open, setOpenState] = useState(read);
  const [tab, setTab] = useState<PaneTab>('paper');
  const setOpen = (next: boolean) => {
    setOpenState(next);
    try {
      localStorage.setItem(STORE, next ? '1' : '0');
    } catch {
      // Private windows may refuse storage; the panel still opens.
    }
  };
  return {
    open,
    tab,
    setOpen,
    show: (next: PaneTab) => {
      setTab(next);
      setOpen(true);
    },
  };
}

const TABS: { id: PaneTab; icon: string }[] = [
  { id: 'paper', icon: 'paper' },
  ...MADE_KINDS.map((id) => ({ id, icon: MADE_ICON[id] })),
  { id: 'calendar', icon: 'calendar' },
  { id: 'saved', icon: 'saved' },
];

/** The panel beside the chat: Paper, the made blocks and the calendar, as in the old app. */
export function RightPane({
  tab,
  onTab,
  schoolId,
  made,
  paperChapter,
  making = null,
  paperTest = null,
  paperDraft = null,
  onCloseDraft,
  mcqPaper = null,
}: {
  tab: PaneTab;
  onTab: (tab: PaneTab) => void;
  schoolId: string;
  /** The block of each kind to show: the one opened, else the chat's latest. */
  made: Record<MadeKind, string | null>;
  paperChapter: { id: string; name: string } | null;
  /** A paper being made from the question bank right now. */
  making?: ApprovalCard | null;
  /** A test the assistant made, shown in the Paper tab. */
  paperTest?: string | null;
  /** Questions drafted from a file, waiting for the teacher's approval. */
  paperDraft?: string | null;
  onCloseDraft?: () => void;
  /** An MCQ paper the assistant wrote (the one opened, else the chat's latest). */
  mcqPaper?: string | null;
}) {
  const has = (id: PaneTab) =>
    id === 'paper'
      ? Boolean(paperChapter || making || paperTest || paperDraft || mcqPaper)
      : id === 'calendar' || id === 'saved' || Boolean(made[id]);
  const shown = tab !== 'paper' && tab !== 'calendar' && tab !== 'saved' ? made[tab] : null;
  return (
    <section
      aria-label={t(`agent.tab.${tab}`)}
      className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-kiwi-bg"
    >
      <div className="relative z-20 flex shrink-0 items-start gap-1 overflow-visible border-kiwi-border border-b px-2 py-1.5 pr-14 sm:px-3 sm:pr-14">
        <div className="flex flex-wrap items-end gap-x-0.5 gap-y-1">
          {TABS.map((x) => {
            const active = x.id === tab;
            const label = t(`agent.tab.${x.id}`);
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => onTab(x.id)}
                aria-pressed={active}
                aria-label={has(x.id) ? label : t('agent.tab.emptyLabel', { label })}
                className={`group relative inline-flex w-[2.65rem] flex-col items-center gap-0.5 rounded-lg px-0.5 py-1 transition ${active ? 'bg-slate-100/95 shadow-sm ring-1 ring-slate-300/80 dark:bg-white/10 dark:ring-white/15' : has(x.id) ? 'hover:bg-slate-50 dark:hover:bg-white/5' : 'opacity-55 hover:bg-slate-50 hover:opacity-90 dark:hover:bg-white/5'}`}
              >
                <span
                  className={`flex size-6 items-center justify-center overflow-hidden rounded-[7px] ring-1 transition ${active ? 'shadow-sm ring-slate-300' : 'ring-slate-200/70 group-hover:ring-slate-300'}`}
                >
                  <img src={skillIcon(x.icon)} alt="" className="size-6 object-cover" />
                </span>
                <span
                  className={`w-full truncate text-center font-semibold text-[8px] leading-none tracking-wide ${active ? 'text-kiwi-text' : 'text-kiwi-muted group-hover:text-kiwi-text'}`}
                >
                  {label}
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-[60] w-max max-w-[11.5rem] -translate-x-1/2 rounded-lg border border-slate-800/10 bg-slate-900 px-2.5 py-1.5 text-left opacity-0 shadow-lg shadow-slate-900/25 transition duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  <span className="block font-semibold text-[11px] text-white leading-tight">
                    {label}
                  </span>
                  <span className="mt-0.5 block font-medium text-[10px] text-slate-300 leading-snug">
                    {has(x.id)
                      ? t(`agent.tab.${x.id}Hint`)
                      : t('agent.tab.none', { label: label.toLowerCase() })}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-slate-900"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {shown && tab !== 'paper' && tab !== 'calendar' && tab !== 'saved' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <MadeView key={shown} kind={tab} source={shown} />
        </div>
      ) : tab === 'saved' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <SavedPanel schoolId={schoolId} />
        </div>
      ) : tab === 'calendar' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <CalendarPane schoolId={schoolId} />
        </div>
      ) : tab === 'paper' && making ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <PaneMaking card={making} />
        </div>
      ) : tab === 'paper' && paperTest ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <PaneTest key={paperTest} schoolId={schoolId} testId={paperTest} />
        </div>
      ) : tab === 'paper' && paperDraft ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <PaneDraft schoolId={schoolId} draftId={paperDraft} onClose={() => onCloseDraft?.()} />
        </div>
      ) : tab === 'paper' && mcqPaper ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <McqPaperView key={mcqPaper} source={mcqPaper} />
        </div>
      ) : tab === 'paper' && paperChapter ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <PaperPanel schoolId={schoolId} chapter={paperChapter} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-6 text-center text-[12px] text-kiwi-muted sm:text-[13px]">
          <p>{t(`agent.empty.${tab}`)}</p>
          {tab === 'paper' && <p className="text-kiwi-faint">{t('agent.empty.paperHint')}</p>}
        </div>
      )}
    </section>
  );
}

/** Top right of the chat: opens the panel (light), or closes it (dark) when open. */
export function PaneToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={open}
      aria-label={open ? t('agent.paneClose') : t('agent.paneOpen')}
      title={open ? t('agent.paneClose') : t('agent.paneOpen')}
      className={`absolute top-3 right-3 z-30 hidden size-8 items-center justify-center rounded-lg border transition lg:flex ${open ? 'border-slate-800 bg-slate-900 text-white' : 'border-kiwi-border bg-kiwi-surface text-kiwi-text-2 hover:bg-kiwi-hover'}`}
    >
      <Glyph size={16}>{open ? GLYPHS.dockWindow : GLYPHS.dockRight}</Glyph>
    </button>
  );
}

/** The thin strip at the right edge while the panel is closed. */
export function PaneEdge({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      title={t('agent.paneShow')}
      aria-label={t('agent.paneShow')}
      className="hidden h-full w-2.5 shrink-0 flex-col items-center justify-center border-kiwi-border border-l bg-kiwi-surface text-kiwi-faint transition-colors hover:bg-kiwi-hover hover:text-kiwi-text lg:flex"
    >
      <Glyph size={12}>{GLYPHS.back}</Glyph>
    </button>
  );
}
