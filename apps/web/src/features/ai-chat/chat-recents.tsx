import type { ResponseOf, routes } from '@kiwiteach/shared';
import { Pin, Search } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { usePath } from '../shell/route';
import { staffSchools } from '../students/school-picker';
import { CHAT_PATH, chatPath, chatTarget } from './paths';
import { useChats } from './use-chats';

type Me = ResponseOf<typeof routes.me>;

/** The sidebar's Chats list: the teacher's chats in the school they are chatting in. */
export function ChatRecents({ me, onOpened }: { me: Me; onOpened: () => void }) {
  const [path, navigate] = usePath();
  const schools = staffSchools(me);
  const target = path.startsWith(CHAT_PATH) ? chatTarget(path) : {};
  const schoolId = schools.find((s) => s.id === target.schoolId)?.id ?? schools[0]?.id ?? null;
  const chats = useChats(schoolId);
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const list = (chats.data?.chats ?? []).filter(
    (c) => !needle || c.title.toLowerCase().includes(needle),
  );

  return (
    <>
      <label className="mb-1.5 flex h-8 shrink-0 items-center gap-2 rounded-lg border border-kiwi-border bg-kiwi-surface-muted px-2">
        <Search aria-hidden="true" className="size-3.5 shrink-0 text-kiwi-muted" />
        <span className="sr-only">{t('shell.searchChats')}</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('shell.searchChats')}
          className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-kiwi-faint"
        />
      </label>
      <p className="mb-0.5 px-1 font-medium text-[10px] text-kiwi-muted uppercase tracking-[0.08em]">
        {t('shell.chats')}
      </p>
      {list.length === 0 ? (
        <p className="px-1 py-1 text-[12px] text-kiwi-muted">
          {needle ? t('chat.noMatch') : t('shell.noChats')}
        </p>
      ) : (
        <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {list.map((c) => {
            const active = schoolId !== null && target.chatId === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    if (schoolId) navigate(chatPath(schoolId, c.id));
                    onOpened();
                  }}
                  className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-kiwi-hover ${active ? 'bg-kiwi-hover font-medium' : ''}`}
                >
                  {c.pinned && (
                    <Pin
                      aria-label={t('chat.pinned')}
                      className="size-3 shrink-0 text-kiwi-muted"
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
