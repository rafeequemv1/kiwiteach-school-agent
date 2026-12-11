import { type AnswerFormat, ApiCallError } from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { errorMessage, type MessageKey, t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ChatHeader, type ChatInfo } from './chat-header';
import { ChatMarkdown } from './chat-markdown';
import { Composer, type PickedChapter } from './composer';
import { CHAT_PATH, chatPath } from './paths';
import { askChat, useChat } from './use-chats';

interface Msg {
  key: string;
  role: 'user' | 'assistant';
  content: string;
  stopped: boolean;
}

const STARTERS: MessageKey[] = [
  'chat.starter.plan',
  'chat.starter.mcq',
  'chat.starter.explain',
  'chat.starter.scheme',
];

/** One chat: its messages, the answer streaming in, and the question box. */
export function Conversation({
  schoolId,
  chatId,
  saved,
}: {
  schoolId: string;
  chatId: string;
  /** The chat is at its own address (it may already have messages). */
  saved: boolean;
}) {
  const [, navigate] = usePath();
  const client = useQueryClient();
  // A chat started here is not fetched: its messages are already on screen.
  const [startedHere, setStartedHere] = useState(false);
  const loaded = useChat(schoolId, chatId, saved && !startedHere);
  const [local, setLocal] = useState<Msg[]>([]);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [chapter, setChapter] = useState<PickedChapter | null>(null);
  const [info, setInfo] = useState<ChatInfo | null>(null);
  // undefined: keep the skill the chat already has.
  const [format, setFormat] = useState<AnswerFormat>('answer');
  const [pickedSkill, setPickedSkill] = useState<string | null | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const history: Msg[] =
    loaded.data?.messages.map((m) => ({
      key: `s${m.id}`,
      role: m.role,
      content: m.content,
      stopped: m.stopped,
    })) ?? [];
  const messages = [...history, ...local];
  const shown: ChatInfo | null =
    info ??
    (loaded.data
      ? {
          title: loaded.data.chat.title,
          pinned: loaded.data.chat.pinned,
          chapterName: loaded.data.chat.chapterName,
        }
      : null);
  const busy = streaming !== null;
  const skillId = pickedSkill !== undefined ? pickedSkill : (loaded.data?.chat.skillId ?? null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, streaming]);
  useEffect(() => () => abort.current?.abort(), []);

  async function send(question = text.trim()) {
    if (!question || busy) return;
    if (!saved) setStartedHere(true);
    setText('');
    setError(null);
    const asked: Msg = { key: `q${Date.now()}`, role: 'user', content: question, stopped: false };
    setLocal((l) => [...l, asked]);
    setStreaming('');
    const controller = new AbortController();
    abort.current = controller;
    let answer = '';
    let stopped = false;
    let accepted = false;
    try {
      await askChat(
        schoolId,
        chatId,
        {
          question,
          chapterId: messages.length === 0 ? (chapter?.id ?? null) : undefined,
          skillId,
          format,
        },
        (e) => {
          if (e.type === 'chat') {
            accepted = true;
            setInfo({ title: e.chat.title, pinned: e.chat.pinned, chapterName: e.chapterName });
            if (!saved) navigate(chatPath(schoolId, chatId), { replace: true });
          } else if (e.type === 'delta') {
            answer += e.text;
            setStreaming(answer);
          } else if (e.type === 'done') {
            stopped = e.stopped;
          } else {
            setError(errorMessage(e.code) ?? e.message);
          }
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        stopped = true;
      } else {
        setError(failureText(err));
        // Refused before it started: nothing was saved, so give the question back.
        if (!accepted && err instanceof ApiCallError) {
          setLocal((l) => l.filter((m) => m !== asked));
          setText(question);
        }
      }
    }
    if (answer) {
      setLocal((l) => [
        ...l,
        { key: `a${Date.now()}`, role: 'assistant', content: answer, stopped },
      ]);
    }
    setStreaming(null);
    abort.current = null;
    void client.invalidateQueries({ queryKey: ['chats', schoolId] });
    void client.invalidateQueries({ queryKey: ['chat', schoolId, chatId] });
  }

  if (saved && !startedHere && loaded.isPending) {
    return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  }
  if (saved && !startedHere && loaded.isError) {
    const gone = loaded.error instanceof ApiCallError && loaded.error.status === 404;
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {gone ? t('error.chat_not_found') : t('chat.loadFailed')}
          <Button onClick={() => navigate(CHAT_PATH)}>{t('shell.newChat')}</Button>
        </span>
      </CenteredMessage>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {shown && (
        <ChatHeader
          schoolId={schoolId}
          chatId={chatId}
          info={shown}
          onChange={setInfo}
          onDeleted={() => navigate(CHAT_PATH)}
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6">
          {messages.length === 0 && !busy ? (
            <Welcome onPick={(q) => setText(q)} />
          ) : (
            messages.map((m) => <Message key={m.key} msg={m} />)
          )}
          {busy &&
            (streaming ? (
              <Message
                msg={{ key: 'live', role: 'assistant', content: streaming, stopped: false }}
              />
            ) : (
              <p role="status" className="animate-pulse text-kiwi-muted text-sm">
                {t('chat.thinking')}
              </p>
            ))}
          {error && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {error}
            </p>
          )}
          <div ref={bottom} />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-3xl gap-1.5 px-4 pb-3">
        <Composer
          schoolId={schoolId}
          text={text}
          onText={setText}
          busy={busy}
          onSend={() => void send()}
          onStop={() => abort.current?.abort()}
          chapter={shown?.chapterName ? { id: '', name: shown.chapterName } : chapter}
          onChapter={setChapter}
          chapterLocked={messages.length > 0 || busy}
          skillId={skillId}
          onSkill={setPickedSkill}
          format={format}
          onFormat={setFormat}
          paperChapter={
            loaded.data?.chat.chapterId && loaded.data.chat.chapterName
              ? { id: loaded.data.chat.chapterId, name: loaded.data.chat.chapterName }
              : chapter
          }
        />
        <p className="text-center text-[11px] text-kiwi-muted">{t('chat.disclaimer')}</p>
      </div>
    </div>
  );
}

function Message({ msg }: { msg: Msg }) {
  if (msg.role === 'user') {
    return (
      <div className="max-w-[85%] justify-self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-kiwi-hover px-4 py-2.5 text-[15px]">
        <span className="sr-only">{t('chat.you')}: </span>
        {msg.content}
      </div>
    );
  }
  return (
    <div className="grid min-w-0 gap-1">
      <span className="sr-only">{t('chat.assistant')}:</span>
      <ChatMarkdown text={msg.content} />
      {msg.stopped && <p className="text-kiwi-muted text-xs">{t('chat.stopped')}</p>}
    </div>
  );
}

function Welcome({ onPick }: { onPick: (question: string) => void }) {
  return (
    <div className="grid justify-items-center gap-5 pt-[8vh] text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-500">
        <Sparkles aria-hidden="true" className="size-6" />
      </span>
      <div className="grid gap-2">
        <h1 className="font-semibold text-2xl tracking-tight">{t('chat.hello')}</h1>
        <p className="max-w-lg text-kiwi-muted text-sm">{t('chat.helloHint')}</p>
      </div>
      <ul className="grid w-full max-w-2xl gap-2 sm:grid-cols-2">
        {STARTERS.map((key) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onPick(t(key))}
              className="h-full w-full rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 text-left text-sm hover:bg-kiwi-hover"
            >
              {t(key)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
