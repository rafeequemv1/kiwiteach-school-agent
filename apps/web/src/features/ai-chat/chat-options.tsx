import { MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { useDismiss, useMenuKeys } from '../../use-menu';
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
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const update = useUpdateChat(schoolId);
  const remove = useDeleteChat(schoolId);
  useDismiss(pos !== null, [menu, trigger], () => setPos(null), { onEscape: false });

  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label={`${t('agent.chatOptions')}: ${chat.title}`}
        title={t('agent.chatOptions')}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        onClick={(e) => {
          if (pos) return setPos(null);
          update.reset();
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
          <OptionsMenu
            ref={menu}
            trigger={trigger}
            pos={pos}
            pinned={chat.pinned}
            onClose={() => setPos(null)}
            onRename={onRename}
            onPin={() => update.mutate({ chatId: chat.id, pinned: !chat.pinned })}
            onDelete={() => setConfirming(true)}
          />,
          document.body,
        )}
      {update.error && (
        <p role="alert" className="px-2 pb-1 text-[11px] text-kiwi-danger">
          {failureText(update.error)}
        </p>
      )}
      {confirming && (
        <Dialog
          role="alertdialog"
          labelledBy="delete-chat-title"
          onClose={() => setConfirming(false)}
          returnFocus={trigger}
        >
          <div className="w-full max-w-sm rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 text-kiwi-text shadow-raised">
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
        </Dialog>
      )}
    </>
  );
}

const ITEM =
  'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] hover:bg-kiwi-hover focus-visible:bg-kiwi-hover focus-visible:outline-none';

/** The menu itself, which takes focus while it is open. */
function OptionsMenu({
  ref,
  trigger,
  pos,
  pinned,
  onClose,
  onRename,
  onPin,
  onDelete,
}: {
  ref: RefObject<HTMLDivElement | null>;
  trigger: RefObject<HTMLButtonElement | null>;
  pos: { top: number; left: number; up: boolean };
  pinned: boolean;
  onClose: () => void;
  onRename: () => void;
  onPin: () => void;
  onDelete: () => void;
}) {
  const keys = useMenuKeys({ onClose, trigger: () => trigger.current });
  const pick = (action: () => void, refocus = true) => {
    if (refocus) keys.restore();
    onClose();
    action();
  };
  return (
    <div
      ref={(el) => {
        keys.ref.current = el;
        ref.current = el;
      }}
      role="menu"
      aria-label={t('agent.chatOptions')}
      onKeyDown={keys.onKeyDown}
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
        tabIndex={-1}
        className={ITEM}
        onClick={() => pick(onRename, false)}
      >
        <Pencil aria-hidden="true" className="size-3.5" />
        {t('chat.rename')}
      </button>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className={ITEM}
        onClick={() => pick(onPin)}
      >
        {pinned ? (
          <PinOff aria-hidden="true" className="size-3.5" />
        ) : (
          <Pin aria-hidden="true" className="size-3.5" />
        )}
        {pinned ? t('chat.unpin') : t('agent.pinTop')}
      </button>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className={`${ITEM} text-red-600 dark:text-red-300`}
        onClick={() => pick(onDelete, false)}
      >
        <Trash2 aria-hidden="true" className="size-3.5" />
        {t('chat.delete')}
      </button>
    </div>
  );
}
