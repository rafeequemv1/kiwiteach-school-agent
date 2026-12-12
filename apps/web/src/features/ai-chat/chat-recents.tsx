import type { ResponseOf, routes } from '@kiwiteach/shared';
import { MessageSquare, Pin, Search } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { staffSchools } from '../students/school-picker';
import { ChatOptions } from './chat-options';
import { CHAT_PATH, chatPath, chatTarget } from './paths';
import { useChats, useUpdateChat } from './use-chats';

type Me = ResponseOf<typeof routes.me>;

const hello = (hour = new Date().getHours()): MessageKey =>
  hour < 12 ? 'agent.goodMorning' : hour < 17 ? 'agent.goodAfternoon' : 'agent.goodEvening';

/** The sidebar's Chats list: the teacher's chats in the school they are chatting in. */
export function ChatRecents({ me, onOpened }: { me: Me; onOpened: () => void }) {
  const [path, navigate] = usePath();
  const schools = staffSchools(me, 'ai.use');
  const target = path.startsWith(CHAT_PATH) ? chatTarget(path) : {};
  const schoolId = schools.find((s) => s.id === target.schoolId)?.id ?? schools[0]?.id ?? null;
  const chats = useChats(schoolId);
  const update = useUpdateChat(schoolId ?? '');
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const searchBox = useRef<HTMLInputElement>(null);
  // "/" anywhere outside a text field jumps to the chat search, as in the old app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      searchBox.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const needle = search.trim().toLowerCase();
  const list = (chats.data?.chats ?? []).filter(
    (c) => !needle || c.title.toLowerCase().includes(needle),
  );

  const rename = (e: FormEvent) => {
    e.preventDefault();
    const next = title.trim();
    if (renaming && next) update.mutate({ chatId: renaming, title: next });
    setRenaming(null);
  };

  return (
    <>
      <label className="mb-1.5 flex h-8 shrink-0 items-center gap-2 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 focus-within:border-kiwi-border-strong">
        <Search aria-hidden="true" className="size-3.5 shrink-0 text-kiwi-muted" />
        <span className="sr-only">{t('shell.searchChats')}</span>
        <input
          ref={searchBox}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('shell.searchChats')}
          className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-kiwi-faint"
        />
        <kbd className="flex size-4 shrink-0 items-center justify-center rounded border border-kiwi-border font-sans text-[10px] text-kiwi-faint">
          /
        </kbd>
      </label>
      <p className="mb-0.5 flex items-center justify-between px-1 font-medium text-[10px] text-kiwi-muted uppercase tracking-[0.08em]">
        {t('shell.chats')}
        <span className="font-normal text-kiwi-faint normal-case tracking-normal">
          {t(hello())}
        </span>
      </p>
      {list.length === 0 ? (
        <p className="px-1 py-1 text-[12px] text-kiwi-muted">
          {needle ? t('chat.noMatch') : t('shell.noChats')}
        </p>
      ) : (
        <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {list.map((c) => {
            const active = schoolId !== null && target.chatId === c.id;
            if (renaming === c.id) {
              return (
                <li key={c.id}>
                  <form onSubmit={rename} className="px-0.5 py-0.5">
                    <label htmlFor="chat-title" className="sr-only">
                      {t('chat.titleLabel')}
                    </label>
                    <input
                      id="chat-title"
                      // biome-ignore lint/a11y/noAutofocus: the field opens because Rename was chosen.
                      autoFocus
                      value={title}
                      maxLength={200}
                      onChange={(e) => setTitle(e.target.value)}
                      onBlur={rename}
                      onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
                      className="w-full rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-1.5 text-[12px] outline-none focus:border-kiwi-border-strong"
                    />
                  </form>
                </li>
              );
            }
            return (
              <li key={c.id} className="group relative">
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  title={c.title}
                  onClick={() => {
                    if (schoolId) navigate(chatPath(schoolId, c.id));
                    onOpened();
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 pr-7 text-left text-[12.5px] transition-colors ${active ? 'bg-kiwi-hover font-medium text-kiwi-text' : 'text-kiwi-text-2 hover:bg-kiwi-hover hover:text-kiwi-text'}`}
                >
                  {c.pinned ? (
                    <Pin aria-label={t('chat.pinned')} className="size-3.5 shrink-0 opacity-80" />
                  ) : (
                    <MessageSquare aria-hidden="true" className="size-3.5 shrink-0 opacity-70" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                </button>
                {schoolId && (
                  <ChatOptions
                    schoolId={schoolId}
                    chat={c}
                    onRename={() => {
                      update.reset();
                      setTitle(c.title);
                      setRenaming(c.id);
                    }}
                    onDeleted={() => {
                      if (active) navigate(CHAT_PATH);
                    }}
                  />
                )}
                {update.error && update.variables?.chatId === c.id && (
                  <p role="alert" className="px-2 pb-1 text-[11px] text-kiwi-danger">
                    {failureText(update.error)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
