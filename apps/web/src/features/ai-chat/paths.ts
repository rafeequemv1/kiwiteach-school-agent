import { APP_PATH } from '@kiwiteach/shared';

export const CHAT_PATH = `${APP_PATH}/ai-chat`;

/** /app/ai-chat/<school>/<chat> → its parts; /app/ai-chat alone is a new chat. */
export function chatTarget(path: string): { schoolId?: string; chatId?: string } {
  const [schoolId, chatId] = path.slice(CHAT_PATH.length).split('/').filter(Boolean);
  return { schoolId, chatId };
}

export const chatPath = (schoolId: string, chatId: string) => `${CHAT_PATH}/${schoolId}/${chatId}`;
