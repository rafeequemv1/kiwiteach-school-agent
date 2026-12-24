import { type AdminChatRow, routes, USAGE_PAGE } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { ChatMarkdown } from '../ai-chat/chat-markdown';
import { failureText } from '../review/errors';
import { AdminLoading, Chip, EmptyState, INPUT, PANEL } from './admin-kit';
import { dateTime, Pager } from './pager';

/** Admin > Users > AI chats: everyone's chats with the AI, newest first. Reading only. */
export function AdminAiChats({
  chatId,
  onOpen,
}: {
  chatId: string | null;
  onOpen: (chatId: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const q = useDeferredValue(search.trim());
  if (chatId) return <Chat chatId={chatId} onBack={() => onOpen(null)} />;
  return (
    <div className="grid min-w-0 gap-3">
      <input
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setOffset(0);
        }}
        placeholder={t('testHistory.chatsSearch')}
        aria-label={t('testHistory.chatsSearch')}
        className={INPUT}
      />
      <ChatList q={q} offset={offset} onOffset={setOffset} onOpen={onOpen} />
    </div>
  );
}

function ChatList({
  q,
  offset,
  onOffset,
  onOpen,
}: {
  q: string;
  offset: number;
  onOffset: (offset: number) => void;
  onOpen: (chatId: string) => void;
}) {
  const chats = useQuery({
    queryKey: ['admin-ai-chats', q, offset],
    queryFn: ({ signal }) =>
      api(routes.adminChats, { query: { q: q || undefined, offset }, signal }),
    placeholderData: keepPreviousData,
  });
  if (chats.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (chats.isError) return <Failure error={chats.error} />;
  const { chats: rows, total } = chats.data;
  if (rows.length === 0) {
    return (
      <EmptyState icon={MessageSquare}>
        {t(q ? 'testHistory.chatsNoMatch' : 'testHistory.chatsNone')}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOpen(r.id)}
              className={`${PANEL} grid w-full min-w-0 items-center gap-x-4 gap-y-1 p-3 text-left text-xs hover:border-kiwi-border-strong md:grid-cols-[1.3fr_2fr_auto_auto]`}
            >
              <Person row={r} />
              <span className="min-w-0 truncate text-kiwi-text text-sm">{r.title}</span>
              <span className="text-kiwi-muted tabular-nums">
                {t('testHistory.messages', { count: r.messages })}
              </span>
              <span className="text-kiwi-muted">{dateTime(r.updatedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Pager
        offset={offset}
        shown={rows.length}
        total={total}
        size={USAGE_PAGE}
        onOffset={onOffset}
      />
    </>
  );
}

function Chat({ chatId, onBack }: { chatId: string; onBack: () => void }) {
  const chat = useQuery({
    queryKey: ['admin-ai-chat', chatId],
    queryFn: ({ signal }) => api(routes.adminChat, { params: { chatId }, signal }),
  });
  return (
    <div className="grid min-w-0 gap-4">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 justify-self-start text-kiwi-muted text-sm hover:text-kiwi-text"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('testHistory.back')}
      </button>
      {chat.isPending && <AdminLoading>{t('common.loading')}</AdminLoading>}
      {chat.isError && <Failure error={chat.error} />}
      {chat.data && (
        <>
          <header className={`${PANEL} grid gap-2 p-4 text-xs`}>
            <h2 className="font-semibold text-base text-kiwi-text">{chat.data.chat.title}</h2>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Person row={chat.data.chat} />
              <Chip>{t(`people.type.${chat.data.chat.accountType ?? 'unset'}`)}</Chip>
              <span className="text-kiwi-muted">{chat.data.chat.schoolName}</span>
              <span className="text-kiwi-muted">{dateTime(chat.data.chat.createdAt)}</span>
            </span>
          </header>
          {chat.data.truncated && (
            <p className="text-kiwi-muted text-xs">{t('testHistory.older')}</p>
          )}
          <ol className="mx-auto grid w-full max-w-3xl gap-4">
            {chat.data.messages.map((m) => (
              <li
                key={m.id}
                className={`grid min-w-0 gap-1 ${m.role === 'user' ? 'justify-items-end' : ''}`}
              >
                <span className="text-[11px] text-kiwi-muted">
                  {m.role === 'user'
                    ? (chat.data.chat.displayName ?? chat.data.chat.email)
                    : t('testHistory.ai')}{' '}
                  · {dateTime(m.createdAt)}
                </span>
                {m.role === 'user' ? (
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-kiwi-hover px-4 py-2.5 text-sm">
                    {m.content}
                  </p>
                ) : (
                  <div className={`${PANEL} min-w-0 p-4 text-sm`}>
                    <ChatMarkdown text={m.content} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function Person({ row }: { row: Pick<AdminChatRow, 'displayName' | 'email'> }) {
  return (
    <span className="grid min-w-0">
      <span className="truncate font-semibold text-kiwi-text text-sm">
        {row.displayName ?? t('adminUi.unnamed')}
      </span>
      <span className="truncate text-kiwi-muted">{row.email}</span>
    </span>
  );
}

function Failure({ error }: { error: Error }) {
  return (
    <p role="alert" className="text-kiwi-danger text-sm">
      {failureText(error)}
    </p>
  );
}
