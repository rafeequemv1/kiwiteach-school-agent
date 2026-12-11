import { ApiCallError } from '@kiwiteach/shared';
import { memo, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { usePath } from '../shell/route';
import { useMemories } from '../skills/use-skills';
import { ContextMeter, estimateUsage } from './agent/context-meter';
import { GLYPHS, Glyph } from './agent/glyphs';
import { greeting } from './agent/greeting';
import { PaneEdge, PaneToggle, RightPane, usePane } from './agent/right-pane';
import { ChatMarkdown } from './chat-markdown';
import { Composer } from './composer';
import { latestMade, type MadeKind, OpenMadeContext } from './made/made-card';
import { CHAT_PATH } from './paths';
import { type Msg, useConversation } from './use-conversation';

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
  const [opened, setOpened] = useState<Partial<Record<MadeKind, string>>>({});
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
  const latest = latestMade(c.messages.filter((m) => m.role === 'assistant').map((m) => m.content));
  const openMade = (kind: MadeKind, source: string) => {
    setOpened((o) => ({ ...o, [kind]: source }));
    pane.show(kind);
  };
  const send = () =>
    void c.send((answer) => {
      // A new deck or map opens in the panel, as the old app's previews did.
      const made = latestMade([answer]);
      const kind: MadeKind | null =
        made.slides !== null ? 'slides' : made.mindmap !== null ? 'mindmap' : null;
      if (kind && wide) {
        setOpened((o) => ({ ...o, [kind]: undefined }));
        pane.show(kind);
      }
    });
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
      onSend={send}
      onStop={c.stop}
      chapter={c.chapter}
      onChapter={c.setChapter}
      chapterLocked={c.messages.length > 0 || c.busy}
      skill={c.skill}
      onSkill={c.setSkill}
      onOpenPaper={() => pane.show('paper')}
    />
  );

  return (
    <OpenMadeContext.Provider value={wide ? openMade : null}>
      <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-kiwi-bg">
        <PaneToggle open={paneOpen} onToggle={() => pane.setOpen(!paneOpen)} />
        <section
          className={`flex h-full min-h-0 w-full flex-col overflow-hidden ${hero ? 'justify-center' : ''} ${paneOpen ? 'lg:w-[42%] lg:min-w-[20rem] lg:shrink-0 lg:border-kiwi-border lg:border-r' : ''}`}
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
                c.messages.map((m) => <Bubble key={m.key} msg={m} />)
              )}
              {c.busy && (
                <Bubble
                  msg={{
                    key: 'live',
                    role: 'assistant',
                    content: c.streaming ?? '',
                    stopped: false,
                  }}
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
                    <p className="min-w-0 truncate text-[10px] text-kiwi-faint">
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
        </section>
        {wide &&
          (paneOpen ? (
            <RightPane
              tab={pane.tab}
              onTab={pane.show}
              schoolId={schoolId}
              slides={opened.slides ?? latest.slides}
              mindmap={opened.mindmap ?? latest.mindmap}
              paperChapter={c.paperChapter}
            />
          ) : (
            <PaneEdge onOpen={() => pane.setOpen(true)} />
          ))}
      </div>
    </OpenMadeContext.Provider>
  );
}

const SMALL =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-0.5 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover';

/** Memoised so a streaming answer re-renders only the live bubble, not every past one. */
const Bubble = memo(function Bubble({ msg }: { msg: Msg }) {
  if (msg.role === 'user') {
    return (
      <div className="ml-8 whitespace-pre-wrap rounded-2xl rounded-br-md bg-kiwi-chat-user px-3.5 py-2.5 text-[12px] text-kiwi-text leading-relaxed sm:text-[13px]">
        <span className="sr-only">{t('chat.you')}: </span>
        {msg.content}
      </div>
    );
  }
  return (
    <div className="mr-2 grid min-w-0 gap-1 rounded-2xl rounded-bl-md bg-kiwi-chat-assistant px-3.5 py-2.5 text-[12px] text-kiwi-text leading-relaxed sm:mr-3 sm:text-[13px]">
      <span className="sr-only">{t('chat.assistant')}:</span>
      {msg.content ? (
        <ChatMarkdown text={msg.content} />
      ) : (
        <p role="status" className="animate-pulse text-kiwi-muted">
          {t('chat.thinking')}
        </p>
      )}
      {msg.stopped && <p className="text-kiwi-muted text-xs">{t('chat.stopped')}</p>}
    </div>
  );
});
