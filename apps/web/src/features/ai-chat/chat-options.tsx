import { MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { useDeleteChat, useUpdateChat } from './use-chats';

interface ChatRow {
  id: string;
  title: string;
  pinned: boolean;
}

/** The "…" beside a chat in the sidebar: Rename, Pin to top, Delete. */
export function ChatOptions({
  schoolId,
  chat,
  onRename,
  onDeleted,
}: {
  schoolId: string;
  chat: ChatRow;
  onRename: () => void;
  onDeleted: () => void;
}) {
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const update = useUpdateChat(schoolId);
  const remove = useDeleteChat(schoolId);

  useEffect(() => {
    if (!pos) return;
    const close = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setPos(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', key);
    };
  }, [pos]);

  const item =
    'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] hover:bg-kiwi-hover';
  return (
    <>
      <button
        type="button"
        aria-label={`${t('agent.chatOptions')}: ${chat.title}`}
        title={t('agent.chatOptions')}
        aria-expanded={pos !== null}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (pos) return setPos(null);
          const r = e.currentTarget.getBoundingClientRect();
          const up = window.innerHeight - r.bottom < 144;
          setPos({ top: up ? r.top - 4 : r.bottom + 4, left: Math.max(8, r.right - 152), up });
        }}
        className={`absolute top-1/2 right-0.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-kiwi-muted transition hover:bg-kiwi-surface-muted hover:text-kiwi-text focus-visible:opacity-100 group-hover:opacity-100 ${pos ? 'opacity-100' : 'opacity-0'}`}
      >
        <MoreHorizontal aria-hidden="true" className="size-3.5" />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            className="kiwi-pop-in fixed z-[120] min-w-[9.5rem] overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-surface py-1 text-kiwi-text shadow-lg"
            style={{
              left: pos.left,
              top: pos.up ? undefined : pos.top,
              bottom: pos.up ? Math.max(8, window.innerHeight - pos.top) : undefined,
            }}
          >
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setPos(null);
                onRename();
              }}
            >
              <Pencil aria-hidden="true" className="size-3.5" />
              {t('chat.rename')}
            </button>
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setPos(null);
                update.mutate({ chatId: chat.id, pinned: !chat.pinned });
              }}
            >
              {chat.pinned ? (
                <PinOff aria-hidden="true" className="size-3.5" />
              ) : (
                <Pin aria-hidden="true" className="size-3.5" />
              )}
              {chat.pinned ? t('chat.unpin') : t('agent.pinTop')}
            </button>
            <button
              type="button"
              role="menuitem"
              className={`${item} text-red-600 dark:text-red-300`}
              onClick={() => {
                setPos(null);
                setConfirming(true);
              }}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              {t('chat.delete')}
            </button>
          </div>,
          document.body,
        )}
      {confirming &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-chat-title"
              className="w-full max-w-sm rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 text-kiwi-text shadow-raised"
            >
              <h2 id="delete-chat-title" className="font-semibold text-[15px]">
                {t('agent.deleteTitle')}
              </h2>
              <p className="mt-1 text-[13px] text-kiwi-muted">
                {t('agent.deleteBody', { title: chat.title })}
              </p>
              {remove.error && (
                <p role="alert" className="mt-2 text-kiwi-danger text-sm">
                  {failureText(remove.error)}
                </p>
              )}
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="rounded-lg border border-kiwi-border px-3 py-1.5 text-[13px] hover:bg-kiwi-hover"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(chat.id, {
                      onSuccess: () => {
                        setConfirming(false);
                        onDeleted();
                      },
                    })
                  }
                  className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-[13px] text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {t('chat.delete')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
