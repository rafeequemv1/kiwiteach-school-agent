import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { usePath } from '../shell/route';
import { SchoolPicker, staffSchools } from '../students/school-picker';
import { Conversation } from './conversation';
import { CHAT_PATH, chatTarget } from './paths';

type Me = ResponseOf<typeof routes.me>;

/**
 * AI chat: /app/ai-chat starts a new chat, /app/ai-chat/<school>/<chat> opens
 * one. A new chat gets its id here, before its first question, and keeps it
 * when the address changes to the chat's own, so the answer streams on.
 */
export function AiChat({ me }: { me: Me }) {
  const schools = staffSchools(me, 'ai.use');
  const [path, navigate] = usePath();
  const target = chatTarget(path);
  const [draft, setDraft] = useState(() => crypto.randomUUID());
  const [pickedSchool, setPickedSchool] = useState<string | null>(null);
  const [lastChat, setLastChat] = useState(target.chatId);

  // Back at /app/ai-chat (New chat): start a fresh draft.
  if (lastChat !== target.chatId) {
    setLastChat(target.chatId);
    if (!target.chatId) setDraft(crypto.randomUUID());
  }

  const school =
    schools.find((s) => s.id === target.schoolId) ??
    schools.find((s) => s.id === pickedSchool) ??
    schools[0];
  if (!school) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-3 p-4 sm:p-6">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.aiChat')}</h1>
        <p className="text-kiwi-muted text-sm">{t('chat.noSchool')}</p>
      </div>
    );
  }
  const chatId = target.chatId ?? draft;
  return (
    <div className="flex h-full min-h-0 flex-col bg-kiwi-bg">
      {!target.chatId && (
        <SchoolPicker
          schools={schools}
          value={school.id}
          onChange={(id) => {
            setPickedSchool(id);
            navigate(CHAT_PATH);
          }}
        />
      )}
      <Conversation
        key={`${school.id}:${chatId}`}
        schoolId={school.id}
        chatId={chatId}
        saved={Boolean(target.chatId)}
        firstName={me.user.displayName?.trim().split(/\s+/)[0] ?? ''}
      />
    </div>
  );
}
