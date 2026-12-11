import { BookOpen, Pin, PinOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { useDeleteChat, useUpdateChat } from './use-chats';

export interface ChatInfo {
  title: string;
  pinned: boolean;
  chapterName: string | null;
}

/** A saved chat's title, chapter and actions: rename, pin, delete. */
export function ChatHeader({
  schoolId,
  chatId,
  info,
  onChange,
  onDeleted,
}: {
  schoolId: string;
  chatId: string;
  info: ChatInfo;
  onChange: (info: ChatInfo) => void;
  onDeleted: () => void;
}) {
  const update = useUpdateChat(schoolId);
  const remove = useDeleteChat(schoolId);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(info.title);
  const error = update.error ?? remove.error;

  function save(e: FormEvent) {
    e.preventDefault();
    const next = title.trim();
    if (!next) return;
    update.mutate(
      { chatId, title: next },
      {
        onSuccess: () => {
          onChange({ ...info, title: next });
          setEditing(false);
        },
      },
    );
  }

  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-kiwi-border border-b px-4 py-2">
      {editing ? (
        <form onSubmit={save} className="flex min-w-0 flex-1 items-center gap-2">
          <label htmlFor="chat-title" className="sr-only">
            {t('chat.titleLabel')}
          </label>
          <input
            id="chat-title"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2 text-sm"
          />
          <QuietButton type="submit" disabled={update.isPending}>
            {t('chat.save')}
          </QuietButton>
          <QuietButton type="button" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </QuietButton>
        </form>
      ) : (
        <div className="grid min-w-0 flex-1">
          <h1 className="truncate font-semibold text-[15px]">{info.title}</h1>
          {info.chapterName && (
            <p className="flex items-center gap-1 truncate text-kiwi-muted text-xs">
              <BookOpen aria-hidden="true" className="size-3 shrink-0" />
              {t('chat.chapter', { name: info.chapterName })}
            </p>
          )}
        </div>
      )}
      {!editing && (
        <div className="flex items-center gap-0.5">
          <QuietButton
            className="inline-flex items-center gap-1"
            disabled={update.isPending}
            onClick={() =>
              update.mutate(
                { chatId, pinned: !info.pinned },
                { onSuccess: () => onChange({ ...info, pinned: !info.pinned }) },
              )
            }
          >
            {info.pinned ? (
              <PinOff aria-hidden="true" className="size-4" />
            ) : (
              <Pin aria-hidden="true" className="size-4" />
            )}
            {info.pinned ? t('chat.unpin') : t('chat.pin')}
          </QuietButton>
          <QuietButton
            onClick={() => {
              setTitle(info.title);
              setEditing(true);
            }}
          >
            {t('chat.rename')}
          </QuietButton>
          <ConfirmButton
            danger
            question={t('chat.deleteConfirm')}
            disabled={remove.isPending}
            onConfirm={() => remove.mutate(chatId, { onSuccess: onDeleted })}
          >
            {t('chat.delete')}
          </ConfirmButton>
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
    </header>
  );
}
