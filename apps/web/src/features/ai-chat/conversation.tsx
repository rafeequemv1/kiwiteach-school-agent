import { ApiCallError, type ApprovalCard } from '@kiwiteach/shared';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { TESTS_PATH } from '../class-tests/paths';
import { CHAT_SHARE, useChatShare } from '../shell/panel-width';
import { ResizeHandle } from '../shell/resize-handle';
import { usePath } from '../shell/route';
import { useMemories } from '../skills/use-skills';
import { ContextMeter, estimateUsage } from './agent/context-meter';
import { GLYPHS, Glyph } from './agent/glyphs';
import { greeting } from './agent/greeting';
import { changedTest, draftIn, lastMadeTest } from './agent/made-in-chat';
import { PaneEdge, PaneToggle, RightPane, usePane } from './agent/right-pane';
import { type AgentActions, AgentContext, useApprovals } from './agent/use-approvals';
import { Bubble } from './bubble';
import { Composer } from './composer';
import { latestMade, type MadeKind, OpenMadeContext } from './made/made-card';
import { MADE_KINDS, madeIn } from './made/made-kinds';
import { OpenMcqContext } from './made/mcq-card';
import { findMcqPaper, latestMcqPaper } from './made/mcq-parse';
import { CHAT_PATH } from './paths';
import { useConversation } from './use-conversation';

const WIDE = '(min-width: 1024px)';

/** True on screens wide enough for the side panel. */
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const q = window.matchMedia(WIDE);
    const on = () => setWide(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return wide;
}

/**
 * One chat, laid out like the old School Agent: the serif greeting and a tall
 * composer on an empty chat, bubbles and a docked composer once it starts, and
 * the Paper / Slides / Mindmap panel beside it on wide screens.
 */
export function Conversation({
  schoolId,
  chatId,
  saved,
  firstName,
}: {
  schoolId: string;
  chatId: string;
  /** The chat is at its own address (it may already have messages). */
  saved: boolean;
  firstName: string;
}) {
  const [, navigate] = usePath();
  const c = useConversation(schoolId, chatId, saved);
  const memories = useMemories();
  const pane = usePane();
  const wide = useWide();
  const { share, setShare } = useChatShare();
  const frame = useRef<HTMLDivElement>(null);
  const frameWidth = () => frame.current?.clientWidth || 1;
  const [opened, setOpened] = useState<Partial<Record<MadeKind, string>>>({});
  const [paperTest, setPaperTest] = useState<string | null>(null);
  const [paperDraft, setPaperDraft] = useState<string | null>(null);
  /** The paper being made from the bank right now (its card), shown filling up in the panel. */
  const [making, setMaking] = useState<ApprovalCard | null>(null);
  /** The MCQ paper the teacher opened from its card (else the chat's latest shows). */
  const [openedMcq, setOpenedMcq] = useState<string | null>(null);
  // A test the teacher just approved opens in the Paper panel straight away,
  // as the old app's paper preview did; a scheduled one shows the calendar.
  const approvals = useApprovals(schoolId, chatId, c.approved, (result) => {
    // What a connected tool sent back goes to the assistant, which sums it up.
    if (result.kind === 'mcp_result') {
      send(t('agent.mcp.continue', { tool: result.tool }));
      return;
    }
    if (result.kind === 'class_test') {
      setMaking(null);
      setPaperDraft(null);
      setPaperTest(result.testId);
    }
    // A test the chat just changed shows with the change.
    const changed = changedTest(result);
    if (changed) {
      setMaking(null);
      setPaperDraft(null);
      setPaperTest(changed);
    }
    if (!wide) return;
    if (result.kind === 'class_test' || changed) {
      pane.show('paper');
    } else if (result.kind === 'scheduled_test') {
      pane.show('calendar');
    }
  });
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [c.messages.length, c.streaming]);

  if (c.loading) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (c.failed) {
    const gone = c.loaded.error instanceof ApiCallError && c.loaded.error.status === 404;
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {gone ? t('error.chat_not_found') : t('chat.loadFailed')}
          <Button onClick={() => navigate(CHAT_PATH)}>{t('shell.newChat')}</Button>
        </span>
      </CenteredMessage>
    );
  }

  const paneOpen = wide && pane.open;
  const empty = c.messages.length === 0 && !c.busy;
  const answers = c.messages.filter((m) => m.role === 'assistant').map((m) => m.content);
  const latest = latestMade(answers);
  const mcqPaper = openedMcq ?? latestMcqPaper(answers);
  // After a reload the chat still shows the paper it made last.
  const showsOther = paperDraft !== null || openedMcq !== null;
  const shownTest = paperTest ?? (showsOther ? null : lastMadeTest(c.messages, approvals.cards));
  // A new paper from the question bank is made as soon as it is asked for: the
  // panel opens on it at once. Every other change still waits for Approve.
  const makePaper = (card: ApprovalCard) => {
    if (card.tool !== 'create_class_test') return;
    setPaperTest(null);
    setPaperDraft(null);
    setOpenedMcq(null);
    setMaking(card);
    if (wide) pane.show('paper');
    approvals.approve(card);
  };
  const openMcq = (source: string) => {
    setMaking(null);
    setPaperTest(null);
    setPaperDraft(null);
    setOpenedMcq(source);
    pane.show('paper');
  };
  const openMade = (kind: MadeKind, source: string) => {
    setOpened((o) => ({ ...o, [kind]: source }));
    pane.show(kind);
  };
  const send = (chip?: string) =>
    void c.send(
      (answer, meta) => {
        if (!wide) return;
        // What was just made opens in the panel, as the old app's previews did;
        // an answer that read the calendar shows the calendar.
        const kind = madeIn(answer);
        if (findMcqPaper(answer)) {
          // An MCQ paper the assistant wrote opens in the Paper tab.
          setPaperTest(null);
          setPaperDraft(null);
          setOpenedMcq(null);
          pane.show('paper');
        } else if (kind) {
          setOpened((o) => ({ ...o, [kind]: undefined }));
          pane.show(kind);
        } else if (draftIn(meta)) {
          // Questions drafted from a file wait in the Paper panel for the teacher's approval.
          setPaperTest(null);
          setPaperDraft(draftIn(meta));
          pane.show('paper');
        } else if (meta?.steps.some((s) => s.ok && s.name === 'exam_calendar')) {
          pane.show('calendar');
        }
      },
      chip,
      makePaper,
    );
  const agent: AgentActions = {
    ...approvals,
    schoolId,
    busy: c.busy,
    wide,
    ask: (text) => send(text),
    openCalendar: () => {
      if (wide) pane.show('calendar');
      else navigate(TESTS_PATH);
    },
    openTest: (testId) => {
      if (!wide) {
        navigate(`${TESTS_PATH}/${schoolId}/${testId}`);
        return;
      }
      setMaking(null);
      setPaperDraft(null);
      setPaperTest(testId);
      pane.show('paper');
    },
    openDraft: (draftId) => {
      if (!wide) return;
      setMaking(null);
      setPaperTest(null);
      setPaperDraft(draftId);
      pane.show('paper');
    },
  };
  const lastAnswer = c.messages.findLast((m) => m.role === 'assistant')?.key;
  const usage = estimateUsage({
    messages: c.messages,
    draft: c.text,
    personalTokens: Math.round(
      (c.skillInstructions.length +
        (memories.data?.memories ?? []).reduce((n, m) => n + m.content.length, 0)) /
        4,
    ),
  });
  const hero = empty && !paneOpen;
  const composer = (
    <Composer
      variant={hero ? 'hero' : 'dock'}
      schoolId={schoolId}
      text={c.text}
      onText={c.setText}
      busy={c.busy}
      onSend={() => send()}
      onStop={c.stop}
      attachments={c.attachments}
      fresh={c.fresh}
      chapter={c.chapter}
      onChapter={c.setChapter}
      chapterLocked={c.messages.length > 0 || c.busy}
      skill={c.skill}
      onSkill={c.setSkill}
      onOpenPaper={() => pane.show('paper')}
    />
  );

  return (
    <AgentContext.Provider value={agent}>
      <OpenMadeContext.Provider value={wide ? openMade : null}>
        <OpenMcqContext.Provider value={wide ? openMcq : null}>
          <div
            ref={frame}
            className="relative flex h-full min-h-0 w-full overflow-hidden bg-kiwi-bg"
          >
            <PaneToggle open={paneOpen} onToggle={() => pane.setOpen(!paneOpen)} />
            <section
              className={`flex h-full min-h-0 w-full flex-col overflow-hidden ${hero ? 'justify-center' : ''} ${paneOpen ? 'relative min-w-[20rem] max-w-[calc(100%-20rem)] shrink-0 border-kiwi-border border-r' : ''}`}
              style={paneOpen ? { width: `${share}%` } : undefined}
            >
              <div
                className={`min-h-0 overflow-y-auto overscroll-contain px-3 pt-12 sm:px-4 sm:pt-14 ${hero ? 'shrink' : 'flex-1 pb-3'}`}
              >
                <div
                  className={`mx-auto flex w-full max-w-3xl flex-col gap-3 ${hero ? '' : 'min-h-full'} ${empty ? 'justify-center' : ''}`}
                >
                  {empty ? (
                    <div
                      className={`flex flex-1 flex-col items-center justify-center px-3 text-center sm:px-6 ${hero ? 'pt-10 sm:pt-16' : 'py-10 sm:py-16'}`}
                    >
                      <div className="mb-6 flex items-center gap-2.5 sm:mb-8">
                        <span className="flex size-9 items-center justify-center rounded-full text-amber-600">
                          <Glyph size={18}>{GLYPHS.sun}</Glyph>
                        </span>
                        <h1 className="font-medium font-serif text-3xl text-kiwi-text tracking-tight sm:text-4xl">
                          {greeting(firstName)}
                        </h1>
                      </div>
                    </div>
                  ) : (
                    c.messages.map((m) => (
                      <Bubble key={m.key} msg={m} last={!c.busy && m.key === lastAnswer} />
                    ))
                  )}
                  {c.busy && (
                    <Bubble
                      msg={{
                        key: 'live',
                        role: 'assistant',
                        content: c.streaming ?? '',
                        stopped: false,
                      }}
                      live={c.live}
                    />
                  )}
                  {c.error && (
                    <p role="alert" className="px-1 text-kiwi-danger text-xs">
                      {c.error}
                    </p>
                  )}
                  <div ref={bottom} className="h-px shrink-0" />
                </div>
              </div>
              {/* The composer stays one element in one place: under the greeting on an
              empty chat, docked at the bottom once it starts. Remounting it would
              drop the focus and stop dictation. */}
              <div
                className={
                  hero
                    ? 'shrink-0 px-3 pb-10 sm:px-4 sm:pb-16'
                    : 'z-10 shrink-0 border-kiwi-border border-t bg-kiwi-surface px-3 py-3 sm:px-4 sm:py-3.5'
                }
              >
                <div
                  className={
                    hero
                      ? 'mx-auto flex w-full max-w-3xl flex-col items-center px-3 text-center sm:px-6'
                      : 'mx-auto w-full max-w-3xl'
                  }
                >
                  {!hero && (
                    <div className="mb-1.5 flex flex-nowrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <ContextMeter usage={usage} placement="above" />
                        <p
                          title={t('chat.disclaimer')}
                          className="min-w-0 truncate text-[10px] text-kiwi-faint"
                        >
                          {t('chat.disclaimer')}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {c.busy && (
                          <button type="button" onClick={c.stop} className={SMALL}>
                            {t('common.cancel')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(CHAT_PATH)}
                          title={t('agent.clearTitle')}
                          className={SMALL}
                        >
                          {t('agent.clear')}
                        </button>
                      </div>
                    </div>
                  )}
                  {composer}
                  {hero && (
                    <div className="mt-2 flex justify-center">
                      <ContextMeter usage={usage} placement="below" />
                    </div>
                  )}
                </div>
              </div>
              {paneOpen && (
                <ResizeHandle
                  label={t('shell.resize')}
                  value={share}
                  min={CHAT_SHARE.min}
                  max={CHAT_SHARE.max}
                  onDrag={(x) => {
                    const left = frame.current?.getBoundingClientRect().left ?? 0;
                    setShare(((x - left) / frameWidth()) * 100);
                  }}
                  onStep={(px) => setShare(share + (px / frameWidth()) * 100)}
                  onReset={() => setShare(CHAT_SHARE.initial)}
                  className="right-0"
                />
              )}
            </section>
            {wide &&
              (paneOpen ? (
                <RightPane
                  tab={pane.tab}
                  onTab={pane.show}
                  schoolId={schoolId}
                  made={
                    Object.fromEntries(
                      MADE_KINDS.map((k) => [k, opened[k] ?? latest[k]]),
                    ) as Record<MadeKind, string | null>
                  }
                  paperChapter={c.paperChapter}
                  making={
                    making && approvals.cards[making.key]?.status !== 'approved' ? making : null
                  }
                  paperTest={shownTest}
                  paperDraft={paperDraft}
                  onCloseDraft={() => setPaperDraft(null)}
                  mcqPaper={mcqPaper}
                />
              ) : (
                <PaneEdge onOpen={() => pane.setOpen(true)} />
              ))}
          </div>
        </OpenMcqContext.Provider>
      </OpenMadeContext.Provider>
    </AgentContext.Provider>
  );
}

const SMALL =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-0.5 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover';
